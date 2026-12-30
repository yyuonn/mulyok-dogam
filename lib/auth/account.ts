import type { Query } from '../court/database'
import { browserHash } from '../court/server'
import { reply, sameOrigin } from '../guestbook/server'
import { accountHash } from './server'

// Moves what a browser published to an account. Every step can be repeated,
// so a request that stopped halfway is finished by sending it again.
export async function linkBrowser(sql: Query, browser: string, account: string) {
  // One vote and one report per person: where both exist, the account's stays.
  await sql`
    delete from shared_votes v where voter_hash = ${browser} and (
      exists (select 1 from shared_votes o where o.trial_id = v.trial_id and o.voter_hash = ${account})
      or exists (select 1 from shared_trials t where t.id = v.trial_id and t.owner_hash = ${account}))`
  await sql`
    delete from shared_votes v where voter_hash = ${account}
      and exists (select 1 from shared_trials t where t.id = v.trial_id and t.owner_hash = ${browser})`
  await sql`
    delete from shared_reports r where reporter_hash = ${browser} and exists (
      select 1 from shared_reports o where o.reporter_hash = ${account}
        and (o.trial_id = r.trial_id or o.comment_id = r.comment_id))`
  await sql`
    delete from shared_reports r where reporter_hash in (${browser}, ${account}) and (
      exists (select 1 from shared_trials t where t.id = r.trial_id and t.owner_hash in (${browser}, ${account}))
      or exists (select 1 from shared_comments c where c.id = r.comment_id and c.author_hash in (${browser}, ${account})))`
  await sql`update shared_votes set voter_hash = ${account} where voter_hash = ${browser}`
  await sql`update shared_reports set reporter_hash = ${account} where reporter_hash = ${browser}`
  await sql`update shared_comments set author_hash = ${account} where author_hash = ${browser}`
  await sql`update shared_trials set owner_hash = ${account} where owner_hash = ${browser}`
}

// The login itself goes last, so a failed attempt can be repeated by the same person.
export async function withdraw(sql: Query, userId: string) {
  const account = accountHash(userId)
  await sql`delete from shared_trials where owner_hash = ${account}`
  await sql`delete from shared_comments where author_hash = ${account}`
  await sql`delete from shared_votes where voter_hash = ${account}`
  await sql`delete from shared_reports where reporter_hash = ${account}`
  await sql`delete from auth_user where id = ${userId}`
}

type Deps = { sql: Query | null; user: (req: Request) => Promise<string | null> }

export async function handleAccount({ sql, user }: Deps, req: Request) {
  if (req.method !== 'GET' && !sameOrigin(req)) return reply(403, { error: 'origin' })
  try {
    const id = sql && (await user(req))
    if (req.method === 'GET') {
      if (!sql || !id) return reply(200, { login: false })
      const [account] = await sql`select "providerId" from auth_account where "userId" = ${id}`
      return reply(200, { login: account?.providerId ?? false })
    }
    if (!sql || !id) return reply(401, { error: 'login' })
    if (req.method === 'DELETE') {
      await withdraw(sql, id)
      return reply(200, { ok: true })
    }
    const browser = browserHash(req)
    if (!browser) return reply(400, { error: 'invalid' })
    await linkBrowser(sql, browser, accountHash(id))
    return reply(200, { ok: true })
  } catch (err) {
    console.warn('[account]', req.method, err instanceof Error ? err.name : 'unknown')
    return reply(503, { error: 'unavailable' })
  }
}
