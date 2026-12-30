import { createHash } from 'node:crypto'
import { neon } from '@neondatabase/serverless'
import type { Query } from '../court/database'
import { UUID } from '../court/rules'
import { AI_PER_DAY } from './contracts'

// Protects the owner's Gemini quota when many browsers, or many made-up keys, arrive on one day.
export const AI_TOTAL_PER_DAY = 200

export type Quota = (key: string | null) => Promise<'ok' | 'spent' | 'invalid'>

export function quotaOn(sql: Query): Quota {
  // One statement per counter, so requests arriving together cannot pass the limit.
  const take = async (who: string, limit: number) =>
    (
      await sql`
        insert into ai_usage as u (day, who, used)
        values ((now() at time zone 'Asia/Seoul')::date, ${who}, 1)
        on conflict (day, who) do update set used = u.used + 1 where u.used < ${limit}
        returning used`
    ).length > 0
  return async (key) => {
    if (!key || !UUID.test(key)) return 'invalid'
    // The prefix keeps these rows from being matched with published trials.
    const who = createHash('sha256').update('ai:' + key).digest('hex')
    if (!(await take(who, AI_PER_DAY)) || !(await take('all', AI_TOTAL_PER_DAY))) return 'spent'
    await sql`delete from ai_usage where day < (now() at time zone 'Asia/Seoul')::date - 7`
    return 'ok'
  }
}

// Without a database nothing can be counted, so nothing is sent.
export const quota: Quota = async (key) => {
  const url = process.env.DATABASE_URL
  if (!url) throw Error('no database')
  return quotaOn(neon(url) as unknown as Query)(key)
}
