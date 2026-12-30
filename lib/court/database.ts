import { neon } from '@neondatabase/serverless'
import { accountOf } from '../auth/server'
import {
  COMMENT_LIST_LIMIT,
  COMMENTS_PER_DAY,
  REPORTS_PER_DAY,
  SHARED_LIST_LIMIT,
  SHARED_PER_DAY,
  VOTES_PER_MINUTE,
  type SharedComment,
  type SharedTrial,
} from './rules'
import type { Change, CourtStore } from './server'

type Row = Record<string, unknown>
export type Query = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Row[]>

const toTrial = (row: Row): SharedTrial => ({
  id: String(row.id),
  title: String(row.title),
  price: Number(row.price),
  category: row.category as SharedTrial['category'],
  worry: String(row.worry),
  evidence: row.evidence as SharedTrial['evidence'],
  decision: (row.decision ?? null) as SharedTrial['decision'],
  createdAt: new Date(row.created_at as string).toISOString(),
  mine: row.mine === true,
  buy: Number(row.buy),
  wait: Number(row.wait),
  myVote: (row.my_vote ?? null) as SharedTrial['myVote'],
  comments: Number(row.comments),
  hidden: row.hidden === true,
  reported: row.reported === true,
})

const toComment = (row: Row): SharedComment => ({
  id: String(row.id),
  message: String(row.message),
  createdAt: new Date(row.created_at as string).toISOString(),
  mine: row.mine === true,
  hidden: row.hidden === true,
  reported: row.reported === true,
})

export function courtStore(sql: Query): CourtStore {
  // Tells a missing trial apart from someone else's.
  async function outcome(rows: Row[], id: string): Promise<Change> {
    if (rows.length) return 'done'
    return (await sql`select 1 from shared_trials where id = ${id}::uuid`).length ? 'denied' : 'missing'
  }
  async function select(owner: string | null, view: 'all' | 'joined' | 'one', id: string | null = null) {
    const rows = await sql`
      select t.id, title, price, category, worry, evidence, decision, t.created_at,
        coalesce(owner_hash = ${owner}::text, false) as mine, v.buy, v.wait, v.my_vote, h.hidden,
        (select count(*) from shared_comments c
          where c.trial_id = t.id and not exists (select 1 from shared_hidden x where x.id = c.id)) as comments,
        exists (select 1 from shared_reports r where r.trial_id = t.id and r.reporter_hash = ${owner}::text) as reported
      from shared_trials t
      cross join lateral (
        select count(*) filter (where vote = 'buy') as buy, count(*) filter (where vote = 'wait') as wait,
          max(vote) filter (where voter_hash = ${owner}::text) as my_vote
        from shared_votes where trial_id = t.id
      ) v
      cross join lateral (select exists (select 1 from shared_hidden x where x.id = t.id) as hidden) h
      where (not h.hidden or owner_hash = ${owner}::text) and case ${view}::text
        when 'joined' then v.my_vote is not null
        when 'one' then t.id = ${id}::uuid
        else true end
      order by t.created_at desc, t.id limit ${SHARED_LIST_LIMIT}`
    return rows.map(toTrial)
  }
  // Authors keep seeing their own hidden comments, marked as hidden.
  async function selectComments(viewer: string | null, trial: string, only: string | null = null) {
    const rows = await sql`
      select c.id, message, c.created_at, coalesce(author_hash = ${viewer}::text, false) as mine, h.hidden,
        exists (select 1 from shared_reports r where r.comment_id = c.id and r.reporter_hash = ${viewer}::text) as reported
      from shared_comments c
      cross join lateral (select exists (select 1 from shared_hidden x where x.id = c.id) as hidden) h
      where trial_id = ${trial}::uuid and (not h.hidden or author_hash = ${viewer}::text)
        and (${only}::uuid is null or c.id = ${only}::uuid)
      order by c.created_at desc, c.id limit ${COMMENT_LIST_LIMIT}`
    return rows.map(toComment)
  }
  const read = async (owner: string | null, id: string) => (await select(owner, 'one', id))[0] ?? null
  return {
    list: select,
    read,
    async add(owner, { title, price, category, worry, evidence }) {
      const proof = JSON.stringify(evidence)
      // A retry after a lost answer returns the trial that was already saved.
      const same = await sql`
        select id from shared_trials
        where owner_hash = ${owner} and title = ${title} and price = ${price}::bigint
          and category = ${category} and worry = ${worry}
          and evidence = ${proof}::text::jsonb and decision is null
        limit 1`
      if (same[0]) return read(owner, String(same[0].id))
      const rows = await sql`
        insert into shared_trials (owner_hash, title, price, category, worry, evidence)
        select ${owner}::text, ${title}::text, ${price}::bigint, ${category}::text, ${worry}::text,
          ${proof}::text::jsonb
        where (select count(*) from shared_trials
            where owner_hash = ${owner} and created_at > now() - interval '1 day') < ${SHARED_PER_DAY}
          and (select count(*) from shared_trials where created_at > now() - interval '1 minute') < 20
        returning id`
      return rows[0] ? read(owner, String(rows[0].id)) : null
    },
    async decide(owner, id, decision) {
      const rows = await sql`
        update shared_trials set decision = ${decision}::text
        where id = ${id}::uuid and owner_hash = ${owner} returning id`
      return outcome(rows, id)
    },
    async present(owner, id, evidence) {
      const rows = await sql`
        update shared_trials set evidence = ${JSON.stringify(evidence)}::text::jsonb
        where id = ${id}::uuid and owner_hash = ${owner} returning id`
      return outcome(rows, id)
    },
    async vote(voter, id, vote) {
      // The lock keeps a vote from slipping in while the owner is deciding.
      const rows = await sql`
        insert into shared_votes (trial_id, voter_hash, vote)
        select t.id, ${voter}::text, ${vote}::text from shared_trials t
        where t.id = ${id}::uuid and owner_hash <> ${voter}::text and decision is null
          and not exists (select 1 from shared_hidden x where x.id = t.id)
          and (select count(*) from shared_votes where created_at > now() - interval '1 minute') < ${VOTES_PER_MINUTE}
        for share of t
        on conflict (trial_id, voter_hash) do update set vote = excluded.vote
        returning trial_id`
      const entry = await read(voter, id)
      if (!entry) return 'missing'
      if (rows.length) return entry
      return entry.mine ? 'denied' : 'closed'
    },
    async comments(viewer, trial) {
      if (!(await read(viewer, trial))) return null
      return selectComments(viewer, trial)
    },
    async addComment(author, trial, message) {
      // A retry after a lost answer returns the comment that was already saved.
      const same = await sql`
        select id from shared_comments
        where trial_id = ${trial}::uuid and author_hash = ${author} and message = ${message} limit 1`
      const rows = same.length ? same : await sql`
        insert into shared_comments (trial_id, author_hash, message)
        select t.id, ${author}::text, ${message}::text from shared_trials t
        where t.id = ${trial}::uuid and decision is null
          and not exists (select 1 from shared_hidden x where x.id = t.id)
          and (select count(*) from shared_comments
            where author_hash = ${author} and created_at > now() - interval '1 day') < ${COMMENTS_PER_DAY}
          and (select count(*) from shared_comments where created_at > now() - interval '1 minute') < 30
        for share of t
        returning id`
      if (rows[0]) return (await selectComments(author, trial, String(rows[0].id)))[0] ?? 'missing'
      const entry = await read(author, trial)
      if (!entry) return 'missing'
      return entry.decision || entry.hidden ? 'closed' : 'wait'
    },
    async removeComment(author, trial, id) {
      const rows = await sql`
        delete from shared_comments
        where id = ${id}::uuid and trial_id = ${trial}::uuid and author_hash = ${author} returning id`
      if (rows.length) return 'done'
      return (await sql`select 1 from shared_comments where id = ${id}::uuid and trial_id = ${trial}::uuid`).length
        ? 'denied'
        : 'missing'
    },
    async report(reporter, trial, comment) {
      const [target] = comment
        ? await sql`
            select author_hash = ${reporter} as mine from shared_comments
            where id = ${comment}::uuid and trial_id = ${trial}::uuid`
        : await sql`select owner_hash = ${reporter} as mine from shared_trials where id = ${trial}::uuid`
      if (!target) return 'missing'
      if (target.mine) return 'denied'
      const trialId = comment ? null : trial
      const saved = () => sql`
        select 1 from shared_reports where reporter_hash = ${reporter}
          and (trial_id = ${trialId}::uuid or comment_id = ${comment}::uuid)`
      const rows = await sql`
        insert into shared_reports (trial_id, comment_id, reporter_hash)
        select ${trialId}::uuid, ${comment}::uuid, ${reporter}::text
        where (select count(*) from shared_reports
          where reporter_hash = ${reporter} and created_at > now() - interval '1 day') < ${REPORTS_PER_DAY}
        on conflict do nothing returning 1`
      return rows.length || (await saved()).length ? 'done' : 'wait'
    },
    async remove(owner, id) {
      return outcome(await sql`delete from shared_trials where id = ${id}::uuid and owner_hash = ${owner} returning id`, id)
    },
  }
}

export function query(): Query | null {
  const url = process.env.DATABASE_URL
  return url ? (neon(url) as unknown as Query) : null
}

export function database(): CourtStore | null {
  const sql = query()
  return sql && { ...courtStore(sql), account: accountOf }
}
