import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanOutfit, lookFor } from '../lib/mul/outfit'
import { restore } from '../lib/mul/storage'
import { fresh } from './fixtures'

test('round glasses appear with the third diary and leave when it is deleted, whatever was chosen', () => {
  assert.equal(lookFor(undefined, 2).eyes, 'none')
  assert.equal(lookFor(undefined, 3).eyes, 'round')
  assert.equal(lookFor({ eyes: 'round' }, 2).eyes, 'none')
  assert.equal(lookFor({ eyes: 'none' }, 5).eyes, 'none')
  assert.deepEqual(lookFor({ eyes: 'heart', hat: 'crown' }, 0), { eyes: 'heart', hat: 'crown', top: 'jacket' })
})

test('unknown decoration is dropped without rejecting the saved records', () => {
  assert.deepEqual(cleanOutfit({ hat: 'crown', top: 'toString', shoes: 'boots', eyes: 3 }), { hat: 'crown' })
  for (const bad of [null, 'crown', [], {}, { hat: 'constructor' }]) assert.equal(cleanOutfit(bad), undefined)
  const data = { ...fresh(), visited: true }
  assert.deepEqual(restore(JSON.stringify({ ...data, outfit: { top: 'hanbok', hat: 'x' } })).outfit, { top: 'hanbok' })
  assert.deepEqual(restore(JSON.stringify({ ...data, outfit: 'broken' })), data)
})

test('sticker characters survive a restore, and an unknown one falls back without losing the diary', () => {
  const diary = { id: 'd', trialId: null, title: '티켓', price: 1, category: '취미', date: '2026-12-30', decision: 'bought',
    worry: '', rating: 5, feeling: '', review: '', retros: [], draft: false, createdAt: 1, sticker: 'love' }
  const read = (face?: string) =>
    restore(JSON.stringify({ ...fresh(), diaries: [{ ...diary, ...(face && { stickerFace: face }) }] })).diaries[0]
  assert.equal(read('dog').stickerFace, 'dog')
  assert.equal(read('man').stickerFace, 'man')
  assert.equal(read('person').stickerFace, 'woman')
  assert.deepEqual(read('dragon'), diary)
  assert.deepEqual(read(), diary)
})
