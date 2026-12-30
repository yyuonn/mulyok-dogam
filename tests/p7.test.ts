import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fresh, ticket } from './fixtures'
import { cacheResult } from '../lib/ai/cache'
import { inputs, validateResult } from '../lib/ai/contracts'
import { month, monthlySummary, readReport } from '../lib/ai/monthly'
import { profile } from '../lib/ai/profile'
import { CATEGORIES } from '../lib/mul/sample-data'
import { saveDiary, deleteDiary, addRetro } from '../lib/mul/actions'
import { openStorage, restore } from '../lib/mul/storage'
import type { AppData, Diary, AiResult } from '../lib/mul/types'

const end = '2027-01-20'
function sample(counts = [4, 5, 6], through = end) {
  let index = 0
  return counts.flatMap((count, i) =>
    Array.from({ length: count }, () => {
      const n = index++
      return {
        ...ticket(),
        id: 'local-' + through + '-' + n,
        date: month(through, 2 - i) + '-01',
        title: '가방' + (n % 3),
        price: 32001,
        category: CATEGORIES[n % 2],
        rating: n % 2 ? 4 : null,
        body: '본문',
        review: '실제 후기',
      }
    }),
  )
}
const windowFor = (diaries: Diary[]) => monthlySummary({ ...fresh(), diaries }, end)
const skip = (d: Diary): Diary => ({ ...d, decision: 'skipped', rating: null })

test('three calendar months cross the year, exclude drafts, duplicate IDs, future dates and outside days', () => {
  for (const counts of [
    [5, 0, 10],
    [4, 5, 5],
    [4, 5, 6],
  ]) {
    const diaries = sample(counts)
    const summary = windowFor([
      ...diaries,
      diaries[0],
      { ...ticket(), draft: true },
      { ...ticket(), id: 'future', date: '2027-01-21' },
      { ...ticket(), date: '2026-10-31' },
    ])
    assert.deepEqual(summary.period, ['2026-11', '2026-12', '2027-01'])
    assert.deepEqual(summary.input.months, counts)
    assert.deepEqual(summary.missing, counts[1] ? [] : ['2026-12'])
    assert.equal(summary.needed, counts[2] === 5 ? 1 : 0)
    assert.equal(summary.eligible, counts[2] === 6)
    assert.equal(inputs.analysis.safeParse(summary.input).success, summary.eligible)
  }
  assert.equal(windowFor([{ ...ticket(), date: end }]).stats.saved.length, 1)
})

test('monthly totals include skipped records, exclude unrated purchases from means and hide free text', () => {
  const diaries = sample().map((d, i) => ({
    ...(i < 5 ? skip(d) : d),
    feeling: i < 7 ? 'private@example.org' : '',
  }))
  const s = windowFor(diaries)
  assert.equal(s.skipRate, 33)
  assert.deepEqual(s.shares, [50, 50, 0, 0, 0])
  assert.equal(s.stats.ratedCount, 5)
  assert.equal(s.stats.avg, 4)
  assert.equal(s.input.categories[0].average, null)
  assert.deepEqual(s.input.feelings, [{ bought: 2, skipped: 5 }])
  assert.doesNotMatch(JSON.stringify(s.input), /가방|32001|local-|2027|2026|본문|후기|private|example/)
  assert(
    !inputs.analysis.safeParse({ ...s.input, feelings: [{ feeling: 'test', bought: 2, skipped: 5 }] })
      .success,
  )
  assert(!inputs.analysis.safeParse({ ...s.input, skipMonths: 0 }).success)
  const allSkipped = windowFor(diaries.map(skip))
  assert.equal(allSkipped.skipRate, 100)
  assert.equal(allSkipped.stats.avg, null)
  assert.equal(profile(allSkipped.input).type, '지갑 수호자')
})

test('all eight profiles have traceable evidence and ties are resolved in the documented order', () => {
  const cases: [string, (d: Diary, i: number) => Diary][] = [
    ['신중한 탐정', (d, i) => ({ ...d, trialId: i < 9 ? 'case-' + i : null, worry: '써 볼까?' })],
    ['취향 수집가', (d) => ({ ...d, category: '식비' })],
    ['소확행 탐험가', (d, i) => (i < 3 ? { ...d, rating: 4, price: 500 } : d)],
    ['감정 여행자', (d, i) => ({ ...d, feeling: i < 4 ? '기대' : '' })],
    ['지갑 수호자', (d, i) => (i < 8 ? skip(d) : d)],
    [
      '호기심 연구원',
      (d, i) => ({
        ...d,
        category: CATEGORIES[i % 5],
        title: '작품 ' + i,
        price: i === 0 ? 770000 : d.price,
      }),
    ],
    [
      '가치 감별사',
      (d, i) =>
        i < 3 ? { ...d, rating: 5, retros: [{ id: 'r', date: end, text: '매일 잘 쓰고 있다' }] } : d,
    ],
    ['균형 조율사', (d, i) => ({ ...d, category: CATEGORIES[i % 5] })],
    ['근거 부족', (d) => d],
  ]
  for (const [type, project] of cases) {
    const s = windowFor(sample().map(project))
    const result = profile(s.input)
    assert.equal(result.type, type)
    assert.equal(s.evidence[result.evidence].length, result.value)
    assert.deepEqual(validateResult('analysis', s.input, result), result, type)
    assert.equal(validateResult('analysis', s.input, { ...result, value: result.value + 1 }), null)
    assert.equal(validateResult('analysis', s.input, { ...result, observation: '100건 구매' }), null)
  }
  const weak = windowFor(sample())
  assert.equal(validateResult('analysis', weak.input, { ...profile(weak.input), type: '취향 수집가' }), null)
  assert.equal(
    profile(windowFor(sample().map((d, i) => ({ ...d, category: '식비', feeling: '기대' }))).input).type,
    '감정 여행자',
  )
})

function analyze(d: AppData, through: string) {
  const s = monthlySummary(d, through)
  const input = inputs.analysis.parse(s.input)
  const row: AiResult = {
    feature: 'analysis',
    source: through.slice(0, 7),
    through,
    mode: 'mock',
    createdAt: 1,
    sourceIds: s.sourceIds,
    request: JSON.stringify(['mock', input, through, s.sourceIds]),
    result: profile(input),
  }
  return cacheResult(d, row, 'mock')
}

function setup() {
  let raw: string | null = null
  const session = openStorage({
    getItem: () => raw,
    setItem: (_, v) => {
      raw = v
    },
    removeItem: () => {
      raw = null
    },
  })
  const periods = ['2026-04-20', '2026-08-20', '2026-09-20']
  session.save((d) => ({
    ...d,
    settings: { aiEnabled: true, permissions: {} },
    diaries: periods.flatMap((t) => sample([5, 5, 5], t)),
  }))
  for (const t of periods) session.save((d) => analyze(d, t))
  return session
}
function valid(d: AppData) {
  return d.aiResults
    ?.filter((r) => readReport(d, r, 'mock', end))
    .map((r) => r.source)
    .sort()
}
test('updates use old and new dates, ignore unrelated drafts, erase stale titles and keep other months', () => {
  const session = setup()
  const all = ['2026-04', '2026-08', '2026-09']
  assert.deepEqual(valid(restore(JSON.stringify(session.data))), all)
  session.save((d) => saveDiary(d, { ...ticket(), date: '2026-08-02', draft: true }))
  assert.deepEqual(valid(session.data), all)
  const moved = session.data.diaries.find((d) => d.date === '2026-06-01')!
  session.save((d) => saveDiary(d, { ...moved, date: '2026-09-12' }))
  assert.deepEqual(valid(session.data), ['2026-04'])
  for (const r of session.data.aiResults!.filter((r) => r.source !== '2026-04')) {
    assert.equal(r.result, null)
    assert.equal(r.request, '')
    assert.equal(r.sourceIds, undefined)
  }
  session.save((d) => analyze(d, '2026-08-20'))
  assert.equal(session.data.aiResults?.length, 3)
  assert.deepEqual(valid(session.data), ['2026-04', '2026-08'])
  session.save((d) => addRetro(d, moved.id, '회고'))
  assert.deepEqual(valid(session.data), ['2026-04', '2026-08'])
})

test('additions, deletion and edits with unchanged totals invalidate only affected periods', () => {
  const session = setup()
  const source = session.data.diaries.find((d) => d.date === '2026-07-01')!
  const changes: ((d: AppData) => AppData)[] = [
    (d) => saveDiary(d, { ...source, body: '집계 변화 없음' }),
    (d) => deleteDiary(d, source.id),
    (d) => saveDiary(d, { ...source, id: 'added' }),
    (d) => addRetro(d, source.id, '후기'),
  ]
  for (const change of changes) {
    const store = setup()
    store.save(change)
    assert.deepEqual(valid(store.data), ['2026-04'])
  }
  session.save((d) => saveDiary(d, { ...ticket(), date: '2026-09-21' }))
  assert.equal(valid(session.data)?.length, 3)
})

test('monthly history survives short-lived cache eviction, and is cleared by disabling AI', () => {
  const session = setup()
  for (let i = 0; i < 34; i++)
    session.save((d) =>
      cacheResult(
        d,
        { feature: 'diary', source: d.diaries[i].id, request: 'x', createdAt: i, result: {} },
        'mock',
      ),
    )
  assert.equal(valid(session.data)?.length, 3)
  session.save((d) => ({ ...d, settings: { aiEnabled: false, permissions: {} } }))
  assert.equal(session.data.aiResults?.length, 0)
})
