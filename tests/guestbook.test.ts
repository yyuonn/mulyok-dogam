import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkMessage, type Entry } from '../lib/guestbook/rules'
import { addEntry, listEntries, type GuestbookStore } from '../lib/guestbook/server'

function memory() {
  const entries: Entry[] = []
  const store: GuestbookStore = {
    list: async () => entries,
    add: async (message) => {
      if (entries.some((x) => x.message === message)) return null
      const entry = { id: entries.length + 1, message, createdAt: '2026-12-30T00:00:00.000Z' }
      entries.unshift(entry)
      return entry
    },
  }
  return { entries, store }
}
const post = (body: unknown, ip: string, headers: Record<string, string> = {}) =>
  new Request('http://localhost:3000/api/guestbook', {
    method: 'POST',
    headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'content-type': 'application/json', 'x-forwarded-for': ip, ...headers },
    body: JSON.stringify(body),
  })

test('방명록은 일상 글을 받고 링크, 연락처, 이름, 긴 글을 막는다', () => {
  for (const text of ['잘 보고 가요!', '3만원 아꼈어요 ㅎㅎ', '지갑 서기 이름이 귀여워요', '2026.12.30 다녀감', '2026-12-30 15:30 방문', '강아지가 귀여워요', '😀'.repeat(100), '가'.repeat(100)])
    assert.deepEqual(checkMessage(text), { message: text }, text)
  assert.deepEqual(checkMessage('  줄을\n\n바꿔요\u202e '), { message: '줄을 바꿔요' })
  for (const text of ['', ' \n ', '\u200b', '가'.repeat(101), 'https://a.b', 'WWW.x', 'example.com 오세요', 'ｅｘａｍｐｌｅ．ｃｏｍ', '010-0000-0000', '010 0000 0000', '010.0000.0000', '000-0000-000000', 'a@b', '김민수가 왔다 감'])
    assert('error' in checkMessage(text), text)
})

test('방명록 서버는 검사를 통과한 글만 저장하고 연속 작성을 막는다', async () => {
  const { entries, store } = memory()
  const now = Date.now()
  const status = async (body: unknown, ip: string, time = now, headers = {}) =>
    (await addEntry(store, post(body, ip, headers), time)).status
  assert.equal(await status({ message: '첫 글' }, 'a', now, { origin: 'https://example.org' }), 403)
  assert.equal(await status({ message: '첫 글' }, 'a', now, { 'content-type': 'text/plain' }), 415)
  for (const body of [null, {}, { message: 1 }, { message: '' }, { message: 'https://a.b' }, { message: 'x'.repeat(40000) }])
    assert.equal(await status(body, 'a'), 400)
  assert.equal(entries.length, 0)
  assert.equal(await status({ message: '첫 글' }, 'a'), 201)
  assert.equal(await status({ message: '둘째 글' }, 'a', now + 1000), 429)
  assert.equal(await status({ message: '첫 글' }, 'b', now + 1000), 429)
  assert.equal(await status({ message: '둘째 글' }, 'a', now + 21000), 201)
  const listed = await listEntries(store)
  assert.equal(listed.headers.get('cache-control'), 'no-store')
  assert.deepEqual((await listed.json()).entries.map((x: Entry) => x.message), ['둘째 글', '첫 글'])
})

test('방명록 DB가 없거나 실패하면 내용을 드러내지 않고 다시 시도할 수 있다', async (t) => {
  t.mock.method(console, 'warn', () => {})
  assert.equal((await listEntries(null)).status, 503)
  assert.equal((await addEntry(null, post({ message: '글' }, 'c'))).status, 503)
  const fail = async () => { throw Error('secret-host') }
  const broken: GuestbookStore = { list: fail, add: fail }
  assert.deepEqual(await (await listEntries(broken)).json(), { error: 'unavailable' })
  for (let i = 0; i < 2; i++) assert.equal((await addEntry(broken, post({ message: '글' }, 'c'))).status, 503)
})
