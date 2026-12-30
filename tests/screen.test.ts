import assert from 'node:assert/strict'
import { test } from 'node:test'
import { evidenceChoices, publicEvidence, replaceEvidence } from '../lib/ai/prepare'
import { parseScreen } from '../lib/mul/screen'
import { fresh } from './fixtures'

test('새로고침하면 보던 화면을 되살리고, 없어진 기록이나 잘못된 값은 버린다', () => {
  const data = fresh()
  const id = data.trials[0].id
  const at = (...views: unknown[]) => JSON.stringify({ stack: views.map((view) => ({ view, scrollY: 40 })), courtTab: 'mine', diaryFilter: 'x' })
  const names = (raw: string | null) => parseScreen(raw, data)?.stack.map((s) => s.view.name)
  assert.deepEqual(names(at({ name: 'court' }, { name: 'trial', id }, { name: 'settings' })), ['court', 'trial', 'settings'])
  assert.deepEqual(names(at({ name: 'court' }, { name: 'trial', id: 'gone' }, { name: 'settings' })), ['court'])
  assert.deepEqual(parseScreen(at({ name: 'home' }, { name: 'account', result: 'done' }), data)?.stack[1].view, { name: 'account' })
  const screen = parseScreen(at({ name: 'court' }), data)!
  assert.deepEqual([screen.courtTab, screen.diaryFilter, screen.dexTab, screen.stack[0].scrollY], ['mine', 'all', 'space', 40])
  for (const bad of [null, '{', '1', '{}', '{"stack":[]}', '{"stack":[null]}', at({ name: 'x' }), at({ name: 'diaryDetail', id: 'gone' })])
    assert.equal(parseScreen(bad, data), null, String(bad))
})

test('한 일기에서 여러 문장을 고르고, 긴 문장도 자르지 않으며, 10개를 넘지 않는다', () => {
  const data = fresh()
  const long = '가'.repeat(120)
  const body = [long, ...Array.from({ length: 11 }, (_, i) => `문장 ${'abcdefghijk'[i]}`)].join('\n')
  data.diaries = [{ id: 'd', trialId: null, title: '가방', price: 1, category: '패션', date: '2026-12-01', decision: 'bought', worry: '', rating: null, feeling: '', review: '', body, retros: [], draft: false, createdAt: 1 }]
  const lines = evidenceChoices(data)[0].lines
  assert.equal(lines.length, 12)
  assert.equal(lines[0], long)
  const items = lines.map((excerpt) => ({ diaryId: 'd', title: '가방', excerpt }))
  const saved = replaceEvidence(data, 'bag', items.slice(0, 10))
  const bag = saved.trials.find((t) => t.id === 'bag')!
  assert.equal(publicEvidence(saved, bag).length, 10)
  assert.equal(replaceEvidence(data, 'bag', items.slice(0, 11)), data)
  assert.equal(replaceEvidence(data, 'bag', [{ ...items[0], excerpt: '꾸민 문장' }]), data)
  // Lines picked when they were cut at 60 characters stay valid.
  assert.equal(publicEvidence(data, { ...bag, evidence: [{ ...items[0], excerpt: long.slice(0, 60) }] }).length, 1)
})
