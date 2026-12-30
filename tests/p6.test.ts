import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cacheResult, writerUses } from '../lib/ai/cache'
import { validateResult, type Input } from '../lib/ai/contracts'
import { publicEvidence, setEvidence, witnessInput } from '../lib/ai/prepare'
import { handleAI } from '../lib/ai/server'
import { addComment, addRetro, deleteDiary, saveDiary, voteTrial } from '../lib/mul/actions'
import { openStorage, restore } from '../lib/mul/storage'
import type { AiResult, AppData } from '../lib/mul/types'
import { fresh, ticket } from './fixtures'

function session() {
  let raw: string | null = null
  const store = openStorage({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value
    },
    removeItem: () => {
      raw = null
    },
  })
  store.save((d) => ({ ...d, diaries: [ticket()], settings: { aiEnabled: true, permissions: {} } }))
  return store
}
const diary = ticket()
const item = { diaryId: diary.id, title: diary.title, excerpt: diary.review }
const entry: AiResult = { feature: 'diary', source: diary.id, request: 'one', result: {}, createdAt: 1 }

test('clerk refresh follows comments and preserves the summary through vote changes', () => {
  const store = session()
  const summarize = (d: AppData) =>
    cacheResult(d, { ...entry, feature: 'clerk', source: 'headphone' }, 'mock')
  store.save(summarize)
  assert.equal(store.save((d) => voteTrial(d, 'headphone', 'wait')).aiResults?.length, 1)
  store.save((d) => addComment(d, 'headphone', '새 의견'))
  assert.equal(store.data.aiResults?.length, 0)
  assert(store.data.trials[0].clerkOutdated)
  assert(!store.save(summarize).trials[0].clerkOutdated)
  assert.equal(store.data.aiResults?.length, 1)
})

test('three successful writer results per diary, retaining different styles separately', () => {
  const store = session()
  for (const request of ['one', 'two', 'one', 'three']) {
    store.save((d) => cacheResult(d, { ...entry, request }, 'mock'))
  }
  assert.deepEqual(
    store.data.aiResults?.map((r) => r.request),
    ['one', 'two'],
  )
  assert.equal(writerUses(store.data, diary.id, 'mock'), 3)
  assert.equal(writerUses(store.data, diary.id, 'adult-kr'), 0)
  assert.equal(writerUses(store.data, 'other', 'mock'), 0)
  store.save((d) => saveDiary(d, { ...diary, body: '직접 작성' }))
  const loaded = restore(JSON.stringify(store.data))
  assert.equal(loaded.diaries[0].body, '직접 작성')
  assert.equal(writerUses(loaded, diary.id, 'mock'), 3)
  assert.equal(
    writerUses(
      store.save((d) => deleteDiary(d, diary.id)),
      diary.id,
      'mock',
    ),
    0,
  )
})

test('mock styles, decisions and regeneration variants are valid at input length boundaries', async (t) => {
  const env = process.env
  process.env = { ...env, MULYOK_AI_MODE: 'mock' }
  t.after(() => {
    process.env = env
  })
  for (const style of ['감성', '담백', '유머'])
    for (const decision of ['bought', 'skipped'])
      for (const size of [1, 40]) {
        const drafts = new Set()
        for (const version of ['1', '2', '3']) {
          const response = await handleAI(
            'diary',
            new Request('http://localhost/api/ai/diary', {
              method: 'POST',
              headers: {
                host: 'localhost',
                origin: 'http://localhost',
                'content-type': 'application/json',
                'x-mulyok-consent': 'approved',
                'x-mulyok-mode': 'mock',
                'x-mulyok-demo-version': version,
              },
              body: JSON.stringify({ style, decision, product: '컵'.repeat(size), reason: '가'.repeat(300) }),
            }),
          )
          assert.equal(response.status, 200, [style, decision, size, version].join(' '))
          const out = await response.json()
          assert.equal(decision, out.decision)
          assert(out.draft.length >= 150 && out.draft.length <= 300)
          assert(!out.draft.includes('가'.repeat(30)))
          drafts.add(out.draft)
        }
        assert.equal(drafts.size, 3)
      }
})

test('reject invented ratings and text contradicting the selected decision', () => {
  const input: Input<'diary'> = { decision: 'skipped', style: '담백', product: '컵' }
  for (const ending of ['나는 구매하기로 했다.', '별점 5점.']) {
    assert.equal(
      validateResult('diary', input, { decision: 'skipped', draft: '글'.repeat(150) + ending }),
      null,
    )
  }
})

test('four calendar months span year boundary and exclude future, drafts and unrelated notes', () => {
  const trial = fresh().trials[2]
  const today = '2027-02-01'
  const data = fresh()
  assert.equal(witnessInput(data, trial, today).hasRecords, false)
  data.diaries = [{ ...ticket(), date: '2027-01-01' }]
  assert.equal(witnessInput(data, trial, today).hasRecords, true)
  assert.equal(witnessInput(data, trial, today).sources.length, 0)
  const base = { ...ticket(), category: trial.category }
  data.diaries.push(
    ...['2026-10-31', '2026-11-01', '2027-02-01', '2027-02-02'].map((date) => ({ ...base, id: date, date })),
    { ...base, id: 'draft', draft: true },
    { ...ticket(), id: 'overlap', review: '가방을 넣어 보니 작았다.' },
  )
  const { start, input, sources } = witnessInput(data, trial, today)
  assert.equal(start, '2026-11-01')
  assert.deepEqual(
    sources.map((s) => s.diary.id),
    ['overlap', '2027-02-01', '2026-11-01'],
  )
  assert.doesNotMatch(JSON.stringify(input), /2026|2027|overlap|ticket/)
  for (const numbers of [[1, 1], [4], [1, 2, 3, 4]]) {
    assert.equal(
      validateResult('witness', input, {
        matches: numbers.map((number) => ({ number, reason: '이유' })),
        question: '질문',
      }),
      null,
    )
  }
  assert.ok(validateResult('witness', input, { matches: [], question: '질문' }))
})

test('withdrawal is available with AI off, and private, stale and invented excerpts cannot appear', () => {
  const store = session()
  store.save((d) => setEvidence(d, 'bag', { ...item, excerpt: '꾸민 문장' }, true))
  assert.equal(publicEvidence(store.data, store.data.trials[2]).length, 0)
  store.save((d) => setEvidence(d, 'bag', item, true))
  const trial = store.data.trials[2]
  assert.equal(publicEvidence(store.data, trial).length, 1)
  assert.equal(publicEvidence(store.data, { ...trial, visibility: 'private' }).length, 0)
  assert.equal(publicEvidence({ ...store.data, diaries: [{ ...ticket(), review: '수정' }] }, trial).length, 0)
  store.save((d) => ({ ...d, settings: { aiEnabled: false, permissions: {} } }))
  assert.equal(publicEvidence(store.data, store.data.trials[2]).length, 1)
  store.save((d) => setEvidence(d, 'bag', item, false))
  assert.equal(publicEvidence(store.data, store.data.trials[2]).length, 0)
})

test('source edit, retro or deletion clears private result and shared excerpt together', () => {
  for (const change of [
    (d: AppData) => saveDiary(d, { ...diary, body: '수정' }),
    (d: AppData) => deleteDiary(d, diary.id),
    (d: AppData) => addRetro(d, diary.id, '추가'),
  ]) {
    const store = session()
    store.save((d) =>
      cacheResult(d, { ...entry, feature: 'witness', source: 'bag', sourceIds: [diary.id] }, 'mock'),
    )
    store.save((d) => setEvidence(d, 'bag', item, true))
    store.save((d) => saveDiary(d, { ...ticket(), id: 'unrelated' }))
    assert.equal(store.data.aiResults?.length, 1)
    assert.equal(store.data.trials[2].evidence?.length, 1)
    store.save(change)
    assert.equal(store.data.aiResults?.length, 0)
    assert.equal(store.data.trials[2].evidence?.length, 0)
  }
})
