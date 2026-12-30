import assert from 'node:assert/strict'
import { test } from 'node:test'
import { handleAccount } from '../lib/auth/account'
import { accountHash, handleAuth, loginProviders, userOf } from '../lib/auth/server'

const request = (method: string, headers: Record<string, string> = {}) =>
  new Request('http://localhost:3000/api/account', {
    method,
    headers: { host: 'localhost:3000', origin: 'http://localhost:3000', ...headers },
  })
const KEY = '11111111-1111-4111-8111-111111111111'

test('로그인은 필요한 설정이 모두 있을 때만 켜진다', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const base = { DATABASE_URL: 'a', BETTER_AUTH_SECRET: 'd', NODE_ENV: 'test' as const }
  const google = { GOOGLE_CLIENT_ID: '1-b.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'c' }
  const kakao = { KAKAO_CLIENT_ID: '0123456789abcdef0123456789abcdef', KAKAO_CLIENT_SECRET: 'Ab3'.repeat(10) }
  const full = { ...base, ...google, ...kakao }
  assert.deepEqual(loginProviders(full), ['kakao', 'google'])
  assert.deepEqual(loginProviders({ ...base, ...google }), ['google'])
  assert.deepEqual(loginProviders({ ...base, ...kakao }), ['kakao'])
  for (const name of ['DATABASE_URL', 'BETTER_AUTH_SECRET']) assert.deepEqual(loginProviders({ ...full, [name]: '' }), [])
  // One login set up wrongly does not take the other one down.
  for (const wrong of [{ GOOGLE_CLIENT_ID: 'GOCSPX-misplaced-secret' }, { GOOGLE_CLIENT_ID: '' }, { GOOGLE_CLIENT_SECRET: '' }])
    assert.deepEqual(loginProviders({ ...full, ...wrong }), ['kakao'])
  for (const wrong of [{ KAKAO_CLIENT_ID: kakao.KAKAO_CLIENT_SECRET }, { KAKAO_CLIENT_SECRET: kakao.KAKAO_CLIENT_ID }, { KAKAO_CLIENT_SECRET: '' }])
    assert.deepEqual(loginProviders({ ...full, ...wrong }), ['google'])
  assert.equal((await handleAuth(request('POST'), null)).status, 404)
  assert.equal(await userOf(request('GET', { cookie: 'better-auth.session_token=x' }), null), null)
  const broken = Promise.reject(Error('down'))
  broken.catch(() => {})
  const back = await handleAuth(new Request('http://localhost:3000/api/auth/callback/google?code=1'), broken)
  assert.deepEqual([back.status, back.headers.get('location')], [302, '/?login=failed'])
  const never = Promise.reject(Error('must not be read'))
  never.catch(() => {})
  assert.equal(await userOf(request('GET', { cookie: 'other=1' }), never), null)
  await assert.rejects(userOf(request('GET', { cookie: 'a=1; __Secure-better-auth.session_token=x' }), never))
})

test('계정 요청은 로그인과 출처를 확인하고 열쇠 원문을 넘기지 않는다', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const values: unknown[] = []
  const sql = async (_: TemplateStringsArray, ...v: unknown[]) => (values.push(...v), [])
  const member = { sql, user: async () => 'u1' }
  const guest = { sql, user: async () => null }
  assert.deepEqual(await (await handleAccount(guest, request('GET'))).json(), { login: false })
  assert.deepEqual(await (await handleAccount({ ...member, sql: null }, request('GET'))).json(), { login: false })
  for (const method of ['POST', 'DELETE']) {
    assert.equal((await handleAccount(guest, request(method, { 'x-mulyok-key': KEY }))).status, 401)
    assert.equal((await handleAccount(member, request(method, { origin: 'https://example.org' }))).status, 403)
  }
  assert.equal((await handleAccount(member, request('POST'))).status, 400)
  assert.equal(values.length, 0)
  assert.equal((await handleAccount(member, request('POST', { 'x-mulyok-key': KEY }))).status, 200)
  assert(values.includes(accountHash('u1')) && !values.includes(KEY))
  assert.equal((await handleAccount(member, request('DELETE'))).status, 200)
  const broken = { sql: async () => { throw Error('secret-host') }, user: async () => 'u1' }
  const res = await handleAccount(broken, request('DELETE'))
  assert.deepEqual([res.status, await res.json()], [503, { error: 'unavailable' }])
})
