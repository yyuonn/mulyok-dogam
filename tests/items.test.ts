import assert from 'node:assert/strict'
import test from 'node:test'
import { itemFor } from '../lib/mul/items'

test('물건 그림은 상품명으로 고르고, 모르면 분야로 고른다', () => {
  for (const [title, kind] of [
    ['그림 도구', 'paint'], ['전시 티켓', 'ticket'], ['컵케이크', 'cake'], ['노트북 가방', 'bag'],
    ['무선 이어폰', 'headphones'], ['보드게임', 'puzzle'], ['읽고 싶던 책', 'book'], ['책상', 'box'],
  ] as const) assert.equal(itemFor(title, '기타'), kind, title)
  assert.deepEqual((['패션', '전자기기', '식비', '취미', '기타'] as const).map((c) => itemFor('새 물건', c)),
    ['clothes', 'laptop', 'meal', 'puzzle', 'box'])
})
