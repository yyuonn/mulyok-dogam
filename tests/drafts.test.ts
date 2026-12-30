import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DRAFT_PREFIX, dropDrafts, readDraft, writeDraft } from '../lib/mul/drafts'
import { fresh } from './fixtures'

function memory() {
  const map = new Map<string, string>()
  return {
    map,
    get length() { return map.size },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  }
}

test('쓰던 글은 바뀐 칸만 남기고, 그사이 저장된 새 기록을 덮지 않는다', () => {
  const s = memory()
  const base = { title: '가방', worry: '', sticker: undefined as string | undefined }
  assert(writeDraft(s, 'trial:a', base, { ...base, title: '새 가방', worry: '무거울까' }, 'd1'))
  assert.deepEqual(readDraft(s, 'trial:a', base, false), { values: { ...base, title: '새 가방', worry: '무거울까' }, id: 'd1' })
  const changed = { ...base, title: '다른 가방' }
  assert.deepEqual(readDraft(s, 'trial:a', changed, false).values, { ...changed, worry: '무거울까' })
  assert.equal(readDraft(s, 'trial:a', changed, true).values.title, '새 가방')
  writeDraft(s, 'trial:b', { ...base, sticker: 'happy' }, base)
  assert.equal(readDraft(s, 'trial:b', { ...base, sticker: 'happy' }, false).values.sticker, undefined)
  writeDraft(s, 'trial:a', base, base)
  assert.equal(s.getItem(DRAFT_PREFIX + 'trial:a'), null)
  for (const bad of ['{', '1', '{}', '{"fields":{"title":[1,2],"x":[1,1]}}']) {
    s.setItem(DRAFT_PREFIX + 'trial:a', bad)
    assert.deepEqual(readDraft(s, 'trial:a', base, true).values, base)
  }
})

test('지운 기록의 쓰던 글만 정리하고, 전체 초기화는 쓰던 글을 모두 지운다', () => {
  const s = memory()
  const data = fresh()
  const kept = ['trial:new', 'guestbook', 'shared:x', 'comment:' + data.trials[0].id]
  for (const k of [...kept, 'retro:gone', 'trial:gone']) writeDraft(s, k, { text: '' }, { text: '글' })
  s.setItem('mulyok-dogam:v1', 'records')
  dropDrafts(s, data)
  assert.deepEqual([...s.map.keys()].sort(), ['mulyok-dogam:v1', ...kept.map((k) => DRAFT_PREFIX + k)].sort())
  dropDrafts(s)
  assert.deepEqual([...s.map.keys()], ['mulyok-dogam:v1'])
})
