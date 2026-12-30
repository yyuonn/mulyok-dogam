// Login, moving a browser's text to an account, logout and withdrawal.
// Better Auth, the app's server code and SQL are real, on PGlite; only Google's and Kakao's pages are imitated.
// Needs the same setup as court-harness.mjs, with both logins from .env.example set to values of the right shape.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { browser, db, errors, person, rows, send, store, url } from './court-harness.mjs'
const require = createRequire(import.meta.url)
const { accountHash, createAuth, handleAuth, userOf } = require('../dist/lib/auth/server.js')
const { handleAccount } = require('../dist/lib/auth/account.js')

await db.exec(readFileSync(new URL('../db/auth.sql', import.meta.url), 'utf8'))
const run = async (q, values) => {
  const text = q.text ?? q
  const r = await db.query(text, values ?? q.values ?? [])
  return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length, command: text.trim().split(/\s/)[0].toUpperCase() }
}
const pool = { connect: async () => ({ query: run, release() {} }), end: async () => {} }
const auth = createAuth(pool, { BETTER_AUTH_SECRET: 's'.repeat(40), BETTER_AUTH_URL: url, DATABASE_URL: 'x', GOOGLE_CLIENT_ID: '1-test.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'test-secret', KAKAO_CLIENT_ID: '0'.repeat(32), KAKAO_CLIENT_SECRET: 'kakao-secret' })
const user = (req) => userOf(req, auth)
store.account = async (req) => { const id = await user(req); return id && accountHash(id) }
const sql = async (s, ...v) => (await db.sql(s, ...v)).rows
const all = async (t) => (await db.query(`select * from ${t}`)).rows

// Google's token endpoint. The code carries the account number.
const part = (v) => Buffer.from(JSON.stringify(v)).toString('base64url')
const realFetch = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const target = String(input.url ?? input)
  if (target === 'https://kauth.kakao.com/oauth/token') {
    const form = new URLSearchParams(String(init.body))
    assert.equal(form.get('client_secret'), 'kakao-secret')
    return Response.json({ access_token: 'secret-' + form.get('code'), refresh_token: 'secret-refresh', token_type: 'bearer', expires_in: 21599 })
  }
  // Sends more than was asked for, as it would if consent items were switched on by mistake.
  if (target === 'https://kapi.kakao.com/v2/user/me')
    return Response.json({ id: Number(new Headers(init.headers).get('authorization').split('secret-')[1]), kakao_account: { email: 'secret-mail@example.org', profile: { nickname: 'secret-nick', profile_image_url: 'https://example.org/secret-face.png' } } })
  if (target !== 'https://oauth2.googleapis.com/token') return realFetch(input, init)
  const sub = new URLSearchParams(String(init.body)).get('code')
  const now = Math.floor(Date.now() / 1000)
  return Response.json({
    access_token: 'secret-access', refresh_token: 'secret-refresh', token_type: 'Bearer', expires_in: 3600, scope: 'openid',
    id_token: [part({ alg: 'RS256', kid: 'k' }), part({ iss: 'https://accounts.google.com', aud: '1-test.apps.googleusercontent.com', sub, iat: now, exp: now + 3600 }), 'sig'].join('.'),
  })
}

const asked = []
// Chrome does not hand redirected requests back to the test, so a redirect becomes a page that moves on by itself.
const move = (to) => ({ status: 200, contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(to)})</script>` })
async function visitor(width, world, sub, by = 'google') {
  const me = await person(width, world)
  me.id = { sub, deny: false }
  me.down = false
  await me.p.route(/\/api\/(auth|account)/, async (route) => {
    const r = route.request()
    if (me.down) return route.abort()
    const headers = await r.allHeaders()
    for (const k of Object.keys(headers)) if (k.startsWith(':')) delete headers[k]
    const req = new Request(r.url(), { method: r.method(), headers: { ...headers, host: new URL(url).host }, body: r.postData() ?? undefined })
    const res = r.url().includes('/api/account') ? await handleAccount({ sql, user }, req) : await handleAuth(req, auth)
    const out = Object.fromEntries(res.headers)
    if (res.headers.getSetCookie().length) out['set-cookie'] = res.headers.getSetCookie().join('\n')
    if (res.status === 302) {
      const { body, contentType } = move(res.headers.get('location'))
      return route.fulfill({ status: 200, headers: { 'content-type': contentType, ...(out['set-cookie'] && { 'set-cookie': out['set-cookie'] }) }, body })
    }
    return route.fulfill({ status: res.status, headers: out, body: await res.text() })
  })
  await me.p.route(/^https:\/\/(accounts\.google|kauth\.kakao)\.com\//, (route) => {
    const q = new URL(route.request().url()).searchParams
    asked.push([q.get('scope'), q.get('prompt')].join())
    const back = new URL(q.get('redirect_uri'))
    back.searchParams.set('state', q.get('state'))
    if (me.id.deny) back.searchParams.set('error', 'access_denied')
    else back.searchParams.set('code', me.id.sub)
    return route.fulfill(move(String(back)))
  })
  me.account = async () => { await me.p.locator('nav').getByText('홈').click(); await me.p.locator('main').getByText('로그인', { exact: true }).click() }
  me.login = async () => {
    await me.account()
    await me.p.getByLabel(/만 14세 이상/).check()
    await me.button(by === 'kakao' ? '카카오 로그인' : '구글로 로그인').click()
  }
  me.loggedIn = () => me.text(`${by === 'kakao' ? '카카오' : '구글'} 계정으로 로그인했어요`).waitFor()
  return me
}

try {
  const [a, b, c] = await Promise.all([visitor(360, undefined, 'google-1'), visitor(430, 'inner', 'google-1'), visitor(390, undefined, '9007', 'kakao')])

  // Before login: a trial by A and one by C, with votes and comments from every side.
  await a.post('기타 가방', '지퍼가 잠길까?'); await a.share(); await a.text('모두에게 공개 중').first().waitFor()
  await c.post('책상', '방에 들어갈까?'); await c.share(); await c.text('모두에게 공개 중').first().waitFor()
  const [bag, desk] = await rows()
  const key = (who) => who.p.evaluate(() => localStorage.getItem('mulyok-dogam:court-key'))
  const vote = (id, k, v) => send('PUT', id, JSON.stringify({ vote: v }), k)
  const say = (id, k, message) => send('POST', id + '/comments', JSON.stringify({ message }), k)
  const [ka, kc] = [await key(a), await key(c)]
  await b.live()
  await b.p.getByRole('group', { name: '기타 가방 투표' }).getByText('사도 좋겠어').click()
  await b.p.getByText(/✓ 내 표/).waitFor()
  await b.p.getByRole('group', { name: '책상 투표' }).getByText('사도 좋겠어').click()
  await b.p.getByText(/✓ 내 표/).nth(1).waitFor()
  const kb = await key(b)
  assert.equal((await vote(desk.id, ka, 'wait')).status, 200)
  assert.equal((await say(desk.id, ka, '치수부터 재 봐')).status, 201)

  // Consent comes first; cancelling at Google returns to the app; an unreachable server is reported.
  await a.account()
  await a.button('구글로 로그인').click()
  await a.text('만 14세 이상인지 확인하고 동의해 주세요.').waitFor()
  await a.audit('login')
  a.id.deny = true
  await a.login()
  await a.text('로그인하지 못했어요. 다시 눌러 주세요.').waitFor()
  assert.equal(new URL(a.p.url()).search, '')
  assert.equal((await all('auth_user')).length, 0)
  a.id.deny = false

  // Login moves what this browser published. Nothing personal is stored.
  await a.login()
  await a.loggedIn()
  await a.audit('account')
  assert.deepEqual([...new Set(asked)], ['openid,select_account'])
  const [u] = await all('auth_user')
  const owner = accountHash(u.id)
  assert.deepEqual([u.name, u.image, /^[0-9a-f]{40}@google\.invalid$/.test(u.email)], ['회원', null, true])
  const stored = JSON.stringify([await all('auth_user'), await all('auth_account'), await all('auth_session')])
  assert(!/secret-|Mozilla|127\.0\.0\.1|eyJ/.test(stored), stored)
  assert.equal((await rows())[0].owner_hash, owner)
  assert.equal((await all('shared_comments'))[0].author_hash, owner)
  // The old browser key alone no longer controls the text.
  assert.equal((await send('DELETE', bag.id, undefined, ka)).status, 403)

  // Second device, same account: its vote on the account's own trial goes, and of two votes on one trial one stays.
  await b.login()
  await b.loggedIn()
  assert.equal((await all('auth_user')).length, 1)
  const votes = await all('shared_votes')
  assert.deepEqual(votes.map((v) => [v.trial_id, v.voter_hash, v.vote]), [[desk.id, owner, 'wait']])
  assert(!JSON.stringify([await rows(), votes]).includes(kb))
  await b.live()
  await b.text('내 고민').waitFor()

  // Someone else's account cannot touch it. Forged requests do nothing.
  c.id.deny = true
  await c.login()
  await c.text('로그인하지 못했어요. 다시 눌러 주세요.').waitFor()
  c.id.deny = false
  await c.login()
  await c.loggedIn()
  await c.p.getByText('다른 기기에서도 카카오로 로그인하면 돼요.').waitFor()
  await c.audit('kakao')
  assert.equal(asked.at(-1), ',select_account')
  assert.equal((await all('auth_user')).length, 2)
  const k = (await all('auth_user')).find((x) => x.id !== u.id)
  assert.deepEqual([k.name, k.image, /^[0-9a-f]{40}@kakao\.invalid$/.test(k.email)], ['회원', null, true])
  assert.deepEqual((await all('auth_account')).map((x) => [x.providerId, x.accountId]).sort(), [['google', 'google-1'], ['kakao', '9007']])
  assert(!/secret-/.test(JSON.stringify([await all('auth_user'), await all('auth_account')])))
  const call = (method, who, extra = {}) =>
    who.p.evaluate(async ([m, h]) => (await fetch('/api/account', { method: m, headers: h })).status, [method, extra])
  const foreign = (method) => handleAccount({ sql, user: async () => u.id }, new Request(url + '/api/account', { method, headers: { host: new URL(url).host, origin: 'https://example.org' } }))
  for (const m of ['POST', 'DELETE']) assert.equal((await foreign(m)).status, 403)
  assert.equal(await call('POST', c), 400)
  for (const path of ['/api/auth/update-user', '/api/auth/list-sessions', '/api/auth/sign-up/email'])
    assert.equal((await handleAuth(new Request(url + path, { method: 'POST' }), auth)).status, 404)
  await c.live()
  assert.equal(await c.text('공개한 고민 삭제').count(), 0)

  // The second device decides nothing but can delete the first device's trial.
  await b.click('공개한 고민 삭제')
  await b.button('삭제하기').click()
  await b.p.locator('li').filter({ hasText: '기타 가방' }).waitFor({ state: 'detached' })
  assert.deepEqual((await rows()).map((t) => t.title), ['책상'])
  // The first device notices and unlinks its local record.
  await a.mine('기타 가방')
  await a.text('모두에게 공개하기').waitFor()

  // Logging out keeps the text; failures are reported and can be repeated.
  await b.account()
  b.down = true
  await b.button('로그아웃').click()
  await b.p.getByText(/로그아웃하지 못했어요/).waitFor()
  b.down = false
  await b.button('로그아웃').click()
  await b.text('로그아웃했어요.').waitFor()
  assert.equal((await all('auth_session')).length, 2)
  assert.equal((await all('shared_comments')).length, 1)

  // An unreadable login must not fall back to the browser key.
  const account = store.account
  store.account = async () => { throw Error('down') }
  const quiet = console.warn; console.warn = () => {}
  assert.equal((await send('GET')).status, 503)
  assert.equal((await say(desk.id, kc, '안녕')).status, 503)
  console.warn = quiet; store.account = account

  // Withdrawal removes the account and everything it published, and nobody else's.
  await a.account()
  await a.button('회원 탈퇴').click()
  await a.audit('withdraw')
  await a.button('탈퇴하기').click()
  await a.text('탈퇴했어요.').waitFor()
  assert.deepEqual([(await all('auth_user')).length, (await all('auth_account')).length, (await all('shared_votes')).length, (await all('shared_comments')).length], [1, 1, 0, 0])
  assert.deepEqual((await rows()).map((t) => t.title), ['책상'])
  assert((await a.data()).trials.some((t) => t.title === '기타 가방'))
  await a.p.reload()
  await a.account()
  await a.button('구글로 로그인').waitFor()

  // The policy page.
  await a.p.goto(url + '/privacy')
  await a.p.getByRole('heading', { name: '개인정보 처리방침' }).waitFor()
  await a.audit('privacy')
  assert.deepEqual(errors, [])
  console.log('Account OK')
} finally {
  await browser.close()
}
