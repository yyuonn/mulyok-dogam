import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkShared, type SharedTrial } from '../lib/court/rules'
import { courtStore } from '../lib/court/database'
import { addComment, changeShared, listComments, listShared, publishShared, readShared, removeComment, removeShared, reportShared, voteShared, type CourtStore } from '../lib/court/server'
import { decideTrial, editTrial, linkShared, markSharedDecision, postTrial } from '../lib/mul/actions'
import { restore } from '../lib/mul/storage'
import { fresh } from './fixtures'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const ID = '33333333-3333-4333-8333-333333333333'
const input = { title: '통학 가방', price: 68000, category: '패션' as const, worry: '지퍼가 잠길까?' }

function request(method: string, body?: unknown, key: string | null = A, headers: Record<string, string> = {}) {
  return new Request('http://localhost:3000/api/court', {
    method,
    headers: {
      host: 'localhost:3000',
      origin: 'http://localhost:3000',
      'content-type': 'application/json',
      ...(key && { 'x-mulyok-key': key }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

test('공개할 고민은 정해진 항목만 남기고 연락처와 잘못된 값을 막는다', () => {
  const extra = { ...input, context: { money: '비밀' }, evidence: [{ diaryId: 'd1', title: '지난 가방', excerpt: '지퍼가 안 잠겼다', body: '비밀' }], owner: 'me' }
  assert.deepEqual(checkShared(extra), { input: { ...input, evidence: [{ title: '지난 가방', excerpt: '지퍼가 안 잠겼다' }] } })
  assert.deepEqual(checkShared({ ...input, worry: ' 3만원이면\n살까? ' }), { input: { ...input, worry: '3만원이면 살까?', evidence: [] } })
  for (const bad of [
    null, [], {}, { ...input, title: ' ' }, { ...input, title: '가'.repeat(41) }, { ...input, worry: '가'.repeat(201) },
    { ...input, price: 0 }, { ...input, price: 1.5 }, { ...input, price: '1' }, { ...input, category: '차' },
    { ...input, worry: 'https://a.b' }, { ...input, worry: '010-0000-0000' }, { ...input, title: '김민수가 준 가방' },
    ...['일기', ['일기'], [{ title: '가방' }], [{ title: '가방', excerpt: '가'.repeat(201) }], [{ title: '가방', excerpt: '010-0000-0000' }], Array(11).fill({ title: '가방', excerpt: '좋다' })].map((evidence) => ({ ...input, evidence })),
  ])
    assert('error' in checkShared(bad), JSON.stringify(bad))
})

test('재판소 서버는 원문 열쇠를 저장소에 넘기지 않고 잘못된 요청을 막는다', async () => {
  const seen: unknown[] = []
  const entry: SharedTrial = { ...input, evidence: [], id: ID, decision: null, createdAt: '2026-12-30T00:00:00.000Z', mine: true, buy: 0, wait: 0, myVote: null, comments: 0, hidden: false, reported: false }
  const store: CourtStore = {
    read: async () => null,
    vote: async (voter) => (seen.push(voter), 'closed'),
    comments: async (viewer) => (seen.push(viewer), null),
    addComment: async (author, _, message) => (seen.push(author, message), 'wait'),
    removeComment: async (author) => (seen.push(author), 'denied'),
    report: async (reporter, _, comment) => (seen.push(reporter, comment), 'done'),
    list: async (owner) => (seen.push(owner), [entry]),
    add: async (owner, value) => (seen.push(owner, value), entry),
    decide: async (owner) => (seen.push(owner), 'denied'),
    present: async (owner, _, evidence) => (seen.push(owner, evidence), 'done'),
    remove: async (owner) => (seen.push(owner), 'missing'),
  }
  const bad: [Promise<Response>, number][] = [
    [publishShared(store, request('POST', input, A, { origin: 'https://example.org' })), 403],
    [publishShared(store, request('POST', input, A, { 'content-type': 'text/plain' })), 415],
    [publishShared(store, request('POST', input, null)), 400],
    [publishShared(store, request('POST', input, 'short')), 400],
    [publishShared(store, request('POST', { ...input, price: -1 })), 400],
    [changeShared(store, request('PATCH', { decision: 'x' }), ID), 400],
    [changeShared(store, request('PATCH', {}), ID), 400],
    [changeShared(store, request('PATCH', { evidence: [{ title: '가방' }] }), ID), 400],
    [changeShared(store, request('PATCH', { evidence: [] }, null), ID), 400],
    [changeShared(store, request('PATCH', { decision: null }), '1 or 1=1'), 400],
    [removeShared(store, request('DELETE', undefined, A, { origin: 'https://example.org' }), ID), 403],
    [removeShared(store, request('DELETE', undefined, null), ID), 400],
  ]
  for (const [res, status] of bad) assert.equal((await res).status, status)
  for (const [body, key, id] of [[{ vote: 'x' }, A, ID], [{ vote: ['buy'] }, A, ID], [{ vote: 'buy' }, null, ID], [{ vote: 'buy' }, A, 'x']] as const)
    assert.equal((await voteShared(store, request('PUT', body, key), id)).status, 400)
  assert.equal((await voteShared(store, request('PUT', { vote: 'buy' }, A, { origin: 'https://example.org' }), ID)).status, 403)
  const say = (body: unknown, key: string | null = A, headers = {}) => addComment(store, request('POST', body, key, headers), ID)
  const flag = (body: unknown, key: string | null = A, headers = {}) => reportShared(store, request('POST', body, key, headers), ID)
  const foreign = { origin: 'https://example.org' }
  for (const body of [{}, { message: ' ' }, { message: 1 }, { message: '가'.repeat(121) }, { message: 'www.a.b' }, { message: '010 0000 0000' }])
    assert.equal((await say(body)).status, 400)
  for (const body of [{}, null, { comment: 1 }, { comment: 'x' }]) assert.equal((await flag(body)).status, 400)
  for (const res of [say({ message: '좋아요' }, null), flag({ comment: null }, null), listComments(store, request('GET'), 'x'), removeComment(store, request('DELETE'), ID, 'x')])
    assert.equal((await res).status, 400)
  for (const res of [say({ message: '좋아요' }, A, foreign), flag({ comment: null }, A, foreign), removeComment(store, request('DELETE', undefined, A, foreign), ID, ID)])
    assert.equal((await res).status, 403)
  assert.deepEqual(seen, [])
  assert.equal((await say({ message: ' 한 번\n써 봐 ' })).status, 429)
  assert.equal(seen[1], '한 번 써 봐')
  assert.equal((await flag({ comment: null })).status, 200)
  assert.equal((await removeComment(store, request('DELETE'), ID, ID)).status, 403)
  assert.equal((await listComments(store, request('GET'), ID)).status, 404)
  assert(!JSON.stringify(seen).includes(A))
  seen.length = 0
  assert.equal((await publishShared(store, request('POST', { ...input, secret: 1 }))).status, 201)
  assert.deepEqual(seen[1], { ...input, evidence: [] })
  assert.equal((await changeShared(store, request('PATCH', { decision: 'bought' }, B), ID)).status, 403)
  const proof = { title: '지난 가방', excerpt: '지퍼가 안 잠겼다' }
  assert.equal((await changeShared(store, request('PATCH', { evidence: [{ ...proof, diaryId: 'd1' }] }), ID)).status, 200)
  assert.deepEqual(seen.pop(), [proof])
  seen.pop()
  assert.equal((await removeShared(store, request('DELETE'), ID)).status, 404)
  assert.equal((await readShared(store, request('GET'), ID)).status, 404)
  assert.equal((await voteShared(store, request('PUT', { vote: 'buy' }, B), ID)).status, 409)
  assert.equal((await listShared(store, request('GET', undefined, null))).status, 200)
  assert.equal(seen.at(-1), null)
  assert(!JSON.stringify(seen).includes(A) && !JSON.stringify(seen).includes(B))
  for (const s of [seen[0], seen[2]]) assert.match(String(s), /^[0-9a-f]{64}$/)
})

test('재판소 DB가 없거나 실패하면 내용을 드러내지 않는다', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const broken = courtStore(async () => { throw Error('secret-host') })
  for (const store of [null, broken])
    for (const res of [listShared(store, request('GET')), publishShared(store, request('POST', input)), removeShared(store, request('DELETE'), ID)]) {
      assert.equal((await res).status, 503)
      assert.deepEqual(await (await res).json(), { error: 'unavailable' })
    }
})

test('공개 연결은 저장 후 복원되고 공개 중에는 수정할 수 없다', () => {
  const hidden = { value: '', show: false }
  const form = { ...input, visibility: 'public' as const, context: { money: hidden, income: hidden, spending: hidden, emotion: hidden } }
  const own = (d: ReturnType<typeof fresh>) => d.trials.find((t) => t.id === 'mine')!
  const posted = postTrial(fresh(), 'mine', form)
  assert.equal(own(posted).sharedId, undefined)
  const shared = restore(JSON.stringify(linkShared(posted, 'mine', ID)))
  assert.equal(own(shared).sharedId, ID)
  assert.equal(editTrial(shared, 'mine', { ...form, title: '다른 물건' }), shared)
  const decided = decideTrial(shared, 'mine', 'skipped', 'd')
  assert.equal(own(decided).sharedDecision, null)
  assert.equal(own(restore(JSON.stringify(markSharedDecision(decided, 'mine', 'skipped')))).sharedDecision, 'skipped')
  const withdrawn = linkShared(shared, 'mine', null)
  assert.equal(own(editTrial(withdrawn, 'mine', { ...form, title: '다른 물건' })).title, '다른 물건')
  assert.throws(() => restore(JSON.stringify({ ...shared, trials: shared.trials.map((t) => ({ ...t, sharedId: 1 })) })))
})
