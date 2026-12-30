import { neon } from '@neondatabase/serverless'
import { SHARED_LIST_LIMIT, SHARED_PER_DAY, type SharedTrial } from './rules'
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
})

export function courtStore(sql: Query): CourtStore {
  // Tells a missing trial apart from someone else's.
  async function outcome(rows: Row[], id: string): Promise<Change> {
    if (rows.length) return 'done'
    return (await sql`select 1 from shared_trials where id = ${id}::uuid`).length ? 'denied' : 'missing'
  }
  return {
    async list(owner) {
      const rows = await sql`
        select id, title, price, category, worry, decision, created_at,
          coalesce(owner_hash = ${owner}::text, false) as mine
        from shared_trials order by created_at desc, id limit ${SHARED_LIST_LIMIT}`
      return rows.map(toTrial)
    },
    async add(owner, { title, price, category, worry }) {
      // A retry after a lost answer returns the trial that was already saved.
      const same = await sql`
        select *, true as mine from shared_trials
        where owner_hash = ${owner} and title = ${title} and price = ${price}::bigint
          and category = ${category} and worry = ${worry} and decision is null
        limit 1`
      if (same[0]) return toTrial(same[0])
      const rows = await sql`
        insert into shared_trials (owner_hash, title, price, category, worry)
        select ${owner}::text, ${title}::text, ${price}::bigint, ${category}::text, ${worry}::text
        where (select count(*) from shared_trials
            where owner_hash = ${owner} and created_at > now() - interval '1 day') < ${SHARED_PER_DAY}
          and (select count(*) from shared_trials where created_at > now() - interval '1 minute') < 20
        returning *, true as mine`
      return rows[0] ? toTrial(rows[0]) : null
    },
    async decide(owner, id, decision) {
      const rows = await sql`
        update shared_trials set decision = ${decision}::text
        where id = ${id}::uuid and owner_hash = ${owner} returning id`
      return outcome(rows, id)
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
