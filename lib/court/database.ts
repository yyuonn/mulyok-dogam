import { neon } from '@neondatabase/serverless'
import { SHARED_LIST_LIMIT, SHARED_PER_DAY, VOTES_PER_MINUTE, type SharedTrial } from './rules'
import type { Change, CourtStore } from './server'

type Row = Record<string, unknown>
export type Query = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Row[]>

const toTrial = (row: Row): SharedTrial => ({
  id: String(row.id),
  title: String(row.title),
  price: Number(row.price),
  category: row.category as SharedTrial['category'],
  worry: String(row.worry),
  decision: (row.decision ?? null) as SharedTrial['decision'],
  createdAt: new Date(row.created_at as string).toISOString(),
  mine: row.mine === true,
  buy: Number(row.buy),
  wait: Number(row.wait),
  myVote: (row.my_vote ?? null) as SharedTrial['myVote'],
})

export function courtStore(sql: Query): CourtStore {
  // Tells a missing trial apart from someone else's.
  async function outcome(rows: Row[], id: string): Promise<Change> {
    if (rows.length) return 'done'
    return (await sql`select 1 from shared_trials where id = ${id}::uuid`).length ? 'denied' : 'missing'
  }
  async function select(owner: string | null, view: 'all' | 'joined' | 'one', id: string | null = null) {
    const rows = await sql`
      select t.id, title, price, category, worry, decision, t.created_at,
        coalesce(owner_hash = ${owner}::text, false) as mine, v.buy, v.wait, v.my_vote
      from shared_trials t
      cross join lateral (
        select count(*) filter (where vote = 'buy') as buy, count(*) filter (where vote = 'wait') as wait,
          max(vote) filter (where voter_hash = ${owner}::text) as my_vote
        from shared_votes where trial_id = t.id
      ) v
      where case ${view}::text
        when 'joined' then v.my_vote is not null
        when 'one' then t.id = ${id}::uuid
        else true end
      order by t.created_at desc, t.id limit ${SHARED_LIST_LIMIT}`
    return rows.map(toTrial)
  }
  const read = async (owner: string | null, id: string) => (await select(owner, 'one', id))[0] ?? null
  return {
    list: select,
    read,
    async add(owner, { title, price, category, worry }) {
      // A retry after a lost answer returns the trial that was already saved.
      const same = await sql`
        select id from shared_trials
        where owner_hash = ${owner} and title = ${title} and price = ${price}::bigint
          and category = ${category} and worry = ${worry} and decision is null
        limit 1`
      if (same[0]) return read(owner, String(same[0].id))
      const rows = await sql`
        insert into shared_trials (owner_hash, title, price, category, worry)
        select ${owner}::text, ${title}::text, ${price}::bigint, ${category}::text, ${worry}::text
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
    async vote(voter, id, vote) {
      // The lock keeps a vote from slipping in while the owner is deciding.
      const rows = await sql`
        insert into shared_votes (trial_id, voter_hash, vote)
        select id, ${voter}::text, ${vote}::text from shared_trials
        where id = ${id}::uuid and owner_hash <> ${voter}::text and decision is null
          and (select count(*) from shared_votes where created_at > now() - interval '1 minute') < ${VOTES_PER_MINUTE}
        for share
        on conflict (trial_id, voter_hash) do update set vote = excluded.vote
        returning trial_id`
      const entry = await read(voter, id)
      if (!entry) return 'missing'
      if (rows.length) return entry
      return entry.mine ? 'denied' : 'closed'
    },
    async remove(owner, id) {
      return outcome(await sql`delete from shared_trials where id = ${id}::uuid and owner_hash = ${owner} returning id`, id)
    },
  }
}

export function database(): CourtStore | null {
  const url = process.env.DATABASE_URL
  return url ? courtStore(neon(url) as unknown as Query) : null
}
