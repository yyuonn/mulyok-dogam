import { neon } from '@neondatabase/serverless'
import { LIST_LIMIT, type Entry } from './rules'
import type { GuestbookStore } from './server'

const toEntry = (row: Record<string, unknown>): Entry => ({
  id: Number(row.id),
  message: String(row.message),
  createdAt: new Date(row.created_at as string).toISOString(),
})

export function database(): GuestbookStore | null {
  const url = process.env.DATABASE_URL
  if (!url) return null
  const sql = neon(url)
  return {
    async list() {
      const rows = await sql`select id, message, created_at from guestbook order by id desc limit ${LIST_LIMIT}`
      return rows.map(toEntry)
    },
    async add(message) {
      const rows = await sql`
        insert into guestbook (message)
        select ${message}::text
        where (select count(*) from guestbook where created_at > now() - interval '1 minute') < 20
          and not exists (
            select 1 from guestbook where message = ${message} and created_at > now() - interval '10 minutes'
          )
        returning id, message, created_at`
      return rows[0] ? toEntry(rows[0]) : null
    },
  }
}
