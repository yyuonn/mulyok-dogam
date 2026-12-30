import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inputs, scopeKey, sensitive, validateResult, type Feature, type Input } from '../lib/ai/contracts'
import { analysisInput, witnessInput } from '../lib/ai/prepare'
import { AI_TOTAL_PER_DAY, quotaOn, type Quota } from '../lib/ai/quota'
import { deploymentMode, handleAI, responseSchema } from '../lib/ai/server'
import { addComment, voteTrial } from '../lib/mul/actions'
import { openStorage } from '../lib/mul/storage'
import { fresh, ticket } from './fixtures'

const diary: Input<'diary'> = { product: '컵', decision: 'bought', style: '감성' }
const clerk = { worry: '필요할까?', comments: ['편해요', '기다려요', '더 고민해요'] }
const witness: Input<'witness'> = {
  product: '컵',
  category: '기타',
  candidates: [{ number: 1, decision: 'skipped', excerpt: '작았어요' }],
}
function history(counts: number[]) {
  return {
    ...fresh(),
    diaries: counts.flatMap((n, i) =>
      Array.from({ length: n }, (_, j) => ({
        ...ticket(),
        id: i + '-' + j,
        date: '2026-' + (10 + i) + '-01',
      })),
    ),
  }
}
const today = '2026-12-29'
const analysis = analysisInput(history([4, 5, 6]), today)
function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost:3000/api/ai/diary', {
    method: 'POST',
    headers: {
      host: 'localhost:3000',
      origin: 'http://localhost:3000',
      'content-type': 'application/json',
      'x-mulyok-consent': 'approved',
      'x-mulyok-mode': process.env.MULYOK_AI_MODE!,
      ...headers,
    },
    body: JSON.stringify(body),
  })
}

const ask = (feature: Feature, req: Request, take: Quota = async () => 'ok') => handleAI(feature, req, take)

test('mock routes validate all four outputs and enforce origin, mode and consent', async (t) => {
  const env = process.env
  process.env = { ...env, MULYOK_AI_MODE: 'mock' }
  t.after(() => {
    process.env = env
  })
  assert.equal(deploymentMode('example.org'), 'off')
  for (const [feature, input] of Object.entries({ clerk, diary, witness, analysis })) {
    const res = await ask(feature as Feature, request(input))
    assert.equal(res.status, 200, feature)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.ok(validateResult(feature as Feature, input, await res.json()))
  }
  const invalidHeaders: Record<string, string>[] = [
    { origin: 'https://example.org' },
    { 'x-mulyok-mode': 'adult-kr' },
    { 'x-mulyok-consent': '' },
    { 'sec-fetch-site': 'cross-site' },
  ]
  for (const headers of invalidHeaders) {
    assert.equal((await ask('diary', request(diary, headers))).status, 403)
  }
  process.env.MULYOK_AI_MODE = 'off'
  assert.equal((await ask('diary', request(diary))).status, 403)
  process.env = { ...env, NODE_ENV: 'production', MULYOK_AI_MODE: '' }
  assert.equal(deploymentMode('localhost:3000'), 'off')
})

test('strict allowlists, missing credentials and simulated upstream failures never retry or echo data', async (t) => {
  const env = process.env
  process.env = { ...env, MULYOK_AI_MODE: 'adult-kr', GEMINI_API_KEY: '', GEMINI_MODEL: 'gemini-test' }
  const original = global.fetch
  t.after(() => {
    global.fetch = original
    process.env = env
  })
  const calls: Request[] = []
  let status = 429
  let answer: unknown = {}
  global.fetch = async (url, options) => {
    calls.push(new Request(url, options))
    if (status === 504) throw new DOMException('timeout', 'TimeoutError')
    return Response.json(
      { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(answer) }] } }] },
      { status },
    )
  }
  assert.equal((await ask('diary', request(diary))).status, 503)
  process.env.GEMINI_API_KEY = 'dummy-server-only'
  const invalid: [Feature, unknown][] = [
    ['diary', { ...diary, price: 1 }],
    ['diary', { ...diary, reason: '010 1234 5678' }],
    ['diary', { ...diary, reason: 'x'.repeat(33000) }],
    ['clerk', { ...clerk, author: 'name' }],
    ['clerk', { ...clerk, comments: ['a', 'b'] }],
    ['witness', { ...witness, candidates: [{ ...witness.candidates[0], id: 1 }] }],
    ['analysis', { ...analysis, categories: analysis.categories.map((c) => ({ ...c, spend: 0 })) }],
  ]
  for (const [feature, input] of invalid) assert.equal((await ask(feature, request(input))).status, 400)
  assert.equal(calls.length, 0)
  for (const [upstream, expected] of [
    [429, 429],
    [504, 504],
    [500, 502],
    [200, 502],
  ]) {
    status = upstream
    const res = await ask('diary', request(diary))
    assert.equal(res.status, expected)
    assert.deepEqual(await res.json(), { error: 'unavailable' })
  }
  answer = { decision: 'bought', draft: '글'.repeat(150) }
  const response = await ask('diary', request(diary))
  assert.deepEqual(await response.json(), answer)
  assert.equal(calls.length, 5)
  for (const call of calls) {
    assert.equal(call.headers.get('x-goog-api-key'), 'dummy-server-only')
    assert(!call.url.includes('dummy-server-only'))
    assert.deepEqual(JSON.parse((await call.json()).contents[0].parts[0].text), diary)
  }
})

test('sensitive inputs and field-specific grants', () => {
  for (const value of [
    '010-0000-0000',
    'sample@example.org',
    '김민수',
    '서울 강남구 테헤란로 123',
    '학번 1234',
    '지출 내역',
    '잔액',
    '3만원',
    '２２，０００원',
    'www.example.org',
  ])
    assert(sensitive(value), value)
  for (const trial of fresh().trials.filter((t) => !t.decision)) assert(!sensitive(trial.worry))
  assert.equal(scopeKey('mock', 'diary', diary), scopeKey('mock', 'diary', { ...diary, style: '담백' }))
  assert.notEqual(scopeKey('mock', 'diary', diary), scopeKey('mock', 'diary', { ...diary, reason: '필요' }))
  assert.notEqual(scopeKey('mock', 'diary', diary), scopeKey('adult-kr', 'diary', diary))
})

test('the answer shape sent to Gemini fixes the analysis figures', () => {
  const { properties } = responseSchema('analysis', analysis) as { properties: Record<string, { enum?: unknown[] }> }
  const { type, evidence, value } = properties
  const answer = { title: '관찰', observation: '기록이 이어졌어요.', action: '이유를 적어 보세요.' }
  assert.ok(
    validateResult('analysis', analysis, {
      ...answer,
      type: type.enum?.[0],
      evidence: evidence.enum?.[0],
      value: value.enum?.[0],
    }),
  )
  for (const [feature, input] of Object.entries({ clerk, diary, witness }))
    assert.ok(Object.keys((responseSchema(feature as Feature, input)).properties).length)
})

// All names are invented.
const particles = ['이', '가', '은', '는', '을', '를', '도', '만', '의', '이랑', '랑', '하고', '와', '과', '에게', '한테', '께서', '보다', '처럼', '부터', '까지', '네', '야', '아', '라고', '이라고', ' 씨가', '님이']

test('names followed by particles are held back in the browser and at the server', async (t) => {
  for (const name of ['김민수', '박지훈', '이은지', '정수아', '최유진'])
    for (const p of particles) {
      assert(sensitive(name + p + ' 추천했어'), name + p)
      assert(sensitive('어제 ' + name + p + ' 같이 봤다.'), name + p)
    }
  const data = { ...fresh(), diaries: [{ ...ticket(), review: '김민수가 추천한 전시였다.' }] }
  assert.deepEqual(witnessInput(data, { ...data.trials[0], category: '취미' }, today).input.candidates, [])

  const env = process.env
  const original = global.fetch
  t.after(() => {
    global.fetch = original
    process.env = env
  })
  let calls = 0
  global.fetch = async () => {
    calls++
    return Response.json({})
  }
  process.env = { ...env, MULYOK_AI_MODE: 'adult-kr', GEMINI_API_KEY: 'dummy', GEMINI_MODEL: 'gemini-test' }
  const bodies: [Feature, unknown][] = [
    ['diary', { ...diary, reason: '김민수가 사라고 했어' }],
    ['diary', { ...diary, feeling: '박지훈은 부러워했다' }],
    ['clerk', { ...clerk, comments: ['편해요', '이은지도 샀어요', '더 고민해요'] }],
    ['witness', { ...witness, worry: '정수아를 따라 살까?' }],
    ['witness', { ...witness, candidates: [{ ...witness.candidates[0], excerpt: '최유진이 빌려 갔다' }] }],
  ]
  for (const [feature, body] of bodies) assert.equal((await ask(feature, request(body))).status, 400)
  assert.equal(calls, 0)
})

test('everyday words that look like names can still be sent', () => {
  for (const text of [
    '강아지가 좋아하는 이미지를 골랐다',
    '어떤 게 나은지는 모르겠어',
    '자주 사용하는지도 중요해',
    '어디에 하는지는 아직 몰라',
    '한가지만 살까? 오로지 하나를',
    '이어지는 할인과 지워지는 얼룩',
    '지정석을 살까 조수석에 둘까',
    '전자동이 편하지만 유치원에서도 쓸까',
    '작은 이유지만 하소연을 했다',
    '안좋아도 버릴 정도는 아니야',
    '고민이 많아서 신발은 다음에 사지',
    '정수기가 필요하고 주머니는 작다',
    '이어폰이 있는데 지하철에서만 쓴다',
    '한정판이라 우산도 같이 샀다',
    '전시회가 좋아서 하루를 다 썼다',
  ])
    assert(!sensitive(text), text)
})

test('invalid decision, invented evidence and unmatched candidate numbers are discarded', () => {
  assert.equal(validateResult('diary', diary, { decision: 'skipped', draft: '글'.repeat(155) }), null)
  assert.equal(
    validateResult('witness', witness, { matches: [{ number: 2, reason: '근거' }], question: '질문' }),
    null,
  )
  const result = {
    type: '근거 부족',
    title: '관찰',
    observation: '충분하지 않음',
    action: '기록',
    evidence: 'rated',
    value: 15,
  }
  assert.ok(validateResult('analysis', analysis, result))
  assert.equal(validateResult('analysis', analysis, { ...result, value: 16 }), null)
})

test('period, privacy and minimum monthly counts are checked locally and on server', () => {
  for (const counts of [
    [5, 0, 10],
    [4, 5, 5],
    [4, 5, 6],
  ]) {
    const payload = analysisInput(history(counts), today)
    assert.deepEqual(payload.months, counts)
    assert.equal(inputs.analysis.safeParse(payload).success, counts[0] === 4 && counts[2] === 6)
    assert.doesNotMatch(JSON.stringify(payload), /티켓|2026|12000|ticket|그림/)
  }
  const data = history([1, 1, 2])
  data.diaries[0].date = '2026-08-31'
  data.diaries[1].review = '가'.repeat(160) + '010-0000-0000'
  data.diaries[2].draft = true
  const { input } = witnessInput(data, { ...data.trials[0], category: '취미' }, today)
  assert.deepEqual(input.candidates, [{ number: 1, decision: 'bought', excerpt: ticket().review }])
})

test('cache follows source edits and deletion, survives vote, cannot overwrite external reset', () => {
  let raw: string | null = null
  const session = openStorage({
    getItem: () => raw,
    setItem: (_, s) => {
      raw = s
    },
    removeItem: () => {
      raw = null
    },
  })
  session.save((d) => ({ ...d, settings: { aiEnabled: true, permissions: {} }, diaries: [ticket()] }))
  function cache() {
    session.save((d) => ({
      ...d,
      aiResults: [
        { feature: 'diary', source: ticket().id },
        { feature: 'clerk', source: 'headphone' },
      ].map((entry) => ({ ...entry, request: '[]', result: {}, createdAt: 1 })),
    }))
  }
  cache()
  assert.equal(session.save((d) => voteTrial(d, 'headphone', 'buy')).aiResults?.length, 2)
  assert.equal(session.save((d) => addComment(d, 'headphone', '추가')).aiResults?.length, 1)
  assert.equal(
    session.save((d) => ({ ...d, diaries: [{ ...ticket(), review: '수정' }] })).aiResults?.length,
    0,
  )
  cache()
  assert.equal(session.save((d) => ({ ...d, diaries: [] })).aiResults?.length, 1)
  raw = null
  assert.equal(session.isCurrent(), false)
  assert.throws(() => session.save((d) => d))
  assert.equal(raw, null)
})

test('실제 AI는 하루 횟수를 넘거나 셀 수 없으면 외부로 보내지 않는다', async (t) => {
  const old = process.env
  process.env = { ...old, MULYOK_AI_MODE: 'adult-kr', GEMINI_API_KEY: 'dummy', GEMINI_MODEL: 'gemini-test', DATABASE_URL: '' }
  t.after(() => (process.env = old))
  t.mock.method(console, 'warn', () => {})
  const sent = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 500 }))
  const spent = await ask('diary', request(diary), async () => 'spent')
  assert.deepEqual([spent.status, await spent.json()], [429, { error: 'daily' }])
  assert.equal((await ask('diary', request(diary), async () => 'invalid')).status, 400)
  assert.equal((await handleAI('diary', request(diary))).status, 503)
  assert.equal(sent.mock.callCount(), 0)
  const values: unknown[] = []
  const key = '11111111-1111-4111-8111-111111111111'
  const count = quotaOn(async (_, ...v) => (values.push(...v), [{ used: 1 }]))
  assert.equal(await count(key), 'ok')
  assert.equal(await count('x'), 'invalid')
  assert.equal(await count(null), 'invalid')
  assert(!values.includes(key) && values.includes(AI_TOTAL_PER_DAY))
})
