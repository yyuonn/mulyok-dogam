import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addComment, addCriterion, addRetro, deleteCriterion, editCriterion, decideTrial, deleteDiary, deleteTrial, editTrial, postTrial, saveDiary, voteTrial } from '../lib/mul/actions'
import { artFor, clerkArt, computeStats, memoFor, savedDiaries, voteCounts } from '../lib/mul/selectors'
import { EXAMPLE_TOUR } from '../lib/mul/sample-data'
import { parsePrice } from '../lib/mul/format'
import { openStorage, restore, STORAGE_KEY } from '../lib/mul/storage'
import type { AppData } from '../lib/mul/types'
import { fixedDate, fresh, rawV1, returningV1, ticket } from './fixtures'

function trial(data: AppData, id: string) {
  const item = data.trials.find(t => t.id === id)
  assert.ok(item)
  return item
}

test('예시 재판과 읽기 전용 도감은 개인 기록에 포함되지 않는다', () => {
  const data = fresh()
  assert.equal(data.visited, false)
  assert.equal(trial(data, 'headphone').price, 129000)
  assert.equal(trial(data, 'headphone').comments.length, 2)
  assert.deepEqual(voteCounts(trial(data, 'headphone')), { buy: 3, wait: 2 })
  assert.deepEqual(voteCounts(trial(data, 'bag')), { buy: 2, wait: 5 })
  assert.deepEqual(EXAMPLE_TOUR.map(x => [x.price, x.rating]), [[42000, 2], [18000, 5]])
  assert.deepEqual(savedDiaries(data), [])
  assert.equal(computeStats(data).spend, 0)
  assert.equal(memoFor(data, '패션'), null)
})

test('같은 표를 반복해도 한 표이며 반대 선택 시 이동한다', () => {
  let data = fresh()
  for (const vote of ['wait', 'wait', 'buy'] as const) {
    data = voteTrial(data, 'headphone', vote)
    assert.deepEqual(voteCounts(trial(data, 'headphone')),
      vote === 'wait' ? { buy: 3, wait: 3 } : { buy: 4, wait: 2 })
  }
})

test('0표 결정 반복 후에도 초안은 하나이며 저장 전 집계에서 제외된다', t => {
  t.mock.timers.enable({ apis: ['Date'], now: fixedDate })
  const hidden = { value: '', show: false }
  const data = postTrial(fresh(), 'mine', {
    title: '가방', price: 68000, category: '패션', worry: '지퍼가 잠길까?', visibility: 'private',
    context: { money: hidden, income: hidden, spending: hidden, emotion: hidden },
  })
  assert.deepEqual(voteCounts(trial(data, 'mine')), { buy: 0, wait: 0 })
  const once = decideTrial(data, 'mine', 'skipped', 'first')
  const twice = decideTrial(once, 'mine', 'skipped', 'second')
  assert.equal(twice.diaries.length, 1)
  const draft = twice.diaries[0]
  assert.equal(draft.id, 'first')
  assert.equal(draft.date, '2026-12-29')
  assert.equal(draft.draft, true)
  assert.equal(computeStats(twice).skippedTotal, 0)
  assert.deepEqual(savedDiaries(twice), [])
  assert.equal(computeStats(decideTrial(fresh(), 'bag', 'bought', 'b')).spend, 0)
})

test('v1 재방문 데이터에 가방 저장 후 미평가 구매로 정정한다', () => {
  const data = returningV1()
  assert.equal(data.version, 1)
  assert.equal(data.visited, true)
  const decided = decideTrial(data, 'bag', 'skipped', 'bag-diary')
  const bag = { ...decided.diaries[0], draft: false, feeling: '후련해요' }
  const saved = saveDiary(decided, bag)
  assert.equal(computeStats(saved).skippedTotal, 68000)
  assert.equal(computeStats(saved).spend, 12000)
  const corrected = saveDiary(saved, { ...bag, decision: 'bought', feeling: '' })
  assert.equal(corrected.trials.find(t => t.id === 'bag')?.decision, 'bought')
  const stats = computeStats(corrected)
  assert.equal(stats.saved.length, 2)
  assert.equal(stats.spend, 80000)
  assert.equal(stats.skippedTotal, 0)
  assert.equal(stats.byCategory.find(c => c.category === '패션')?.avg, null)
  assert.equal(stats.byCategory.find(c => c.category === '취미')?.avg, 5)
  assert.equal(stats.byCategory.reduce((n, c) => n + c.ratedCount, 0), 1)
})

test('후기 → 회고 → 같은 분야 기준 순으로 메모가 바뀐다', () => {
  const data = saveDiary(fresh(), ticket())
  assert.equal(memoFor(data, '취미')?.kind, 'note')
  const updated = addRetro(data, ticket().id, '벤치가 좋았다')
  const memo = memoFor(updated, '취미')
  assert.ok(memo?.kind === 'note')
  assert.equal(memo.text, '벤치가 좋았다')
  const result = addCriterion(updated, {
    id: 'seat', category: '취미', text: '앉을 곳 확인', sourceDiaryId: ticket().id, createdAt: 1,
  })
  assert.equal(memoFor(result, '취미')?.kind, 'criterion')
  assert.equal(memoFor(result, '패션'), null)
  assert.equal(savedDiaries(result).length, 1)
})

test('가격은 양의 정수만 허용한다', () => {
  for (const raw of ['', ' ', '0', '-1', '1.5', '1,,0', '79,00', '100,', '1e3']) assert.equal(parsePrice(raw), null)
  assert.equal(parsePrice('68,000'), 68000)
})

function mockStorage() {
  return {
    raw: rawV1() as string | null,
    getItem(key: string) { assert.equal(key, STORAGE_KEY); return this.raw },
    setItem(key: string, value: string) { assert.equal(key, STORAGE_KEY); this.raw = value },
    removeItem(key: string) { assert.equal(key, STORAGE_KEY); this.raw = null },
  }
}

test('v1 읽기는 원본을 유지하고 첫 저장에서 설정과 변경 시각을 추가한다', () => {
  const storage = mockStorage()
  const raw = storage.raw
  const session = openStorage(storage)
  assert.equal(storage.raw, raw)
  assert.equal(session.data.settings.aiEnabled, false)
  session.save(d => voteTrial(d, 'headphone', 'buy'))
  const restored = openStorage(storage).data
  assert.ok(restored.updatedAt > 0)
  assert.deepEqual(restored.diaries, returningV1().diaries)
  assert.equal(trial(restored, 'headphone').myVote, 'buy')
})

test('읽기 차단과 손상·미지원 저장본은 초기 데이터로 대체하지 않는다', () => {
  assert.throws(() => openStorage({ ...mockStorage(), getItem() { throw Error() } }))
  for (const raw of ['', '{', 'null', JSON.stringify({ ...fresh(), version: 2 }),
    JSON.stringify({ ...fresh(), diaries: [null] }), JSON.stringify({ ...fresh(), trials: [{}] })]) {
    const storage = { ...mockStorage(), raw }
    assert.throws(() => openStorage(storage))
    assert.equal(storage.raw, raw)
  }
  assert.deepEqual(restore(null), fresh())
})

test('저장 용량 초과 시 전시와 원본을 유지하고 재시도할 수 있다', () => {
  const storage = mockStorage()
  const session = openStorage(storage)
  const before = storage.raw
  const save = storage.setItem
  storage.setItem = () => { throw Error('quota') }
  const add = (d: AppData) => saveDiary(d, { ...ticket(), id: 'other' })
  assert.throws(() => session.save(add))
  assert.equal(storage.raw, before)
  assert.equal(savedDiaries(session.data).length, 1)
  storage.setItem = save
  assert.equal(savedDiaries(session.save(add)).length, 2)
})

test('다른 탭의 변경을 덮어쓰지 않고 초기화도 성공 시에만 반영한다', () => {
  const storage = mockStorage()
  const session = openStorage(storage)
  storage.raw = JSON.stringify(fresh())
  assert.throws(() => session.save(d => d))
  assert.throws(() => session.reset())
  storage.raw = rawV1()
  const remove = storage.removeItem
  storage.removeItem = () => { throw Error() }
  assert.throws(() => session.reset())
  assert.equal(session.data.visited, true)
  storage.removeItem = remove
  assert.deepEqual(session.reset(), fresh())
  assert.equal(storage.raw, null)
})

test('투표 전 의견은 예시 표와 댓글을 유지하고 내용과 작성 시각을 저장한다', t => {
  t.mock.timers.enable({ apis: ['Date'], now: fixedDate })
  const data = fresh()
  const initial = trial(data, 'headphone')
  assert.equal(addComment(data, 'headphone', '   '), data)
  const next = addComment(data, 'headphone', '  직접 써 봐  ')
  const saved = trial(restore(JSON.stringify(next)), 'headphone')
  assert.deepEqual(saved.comments.slice(0, 2), initial.comments)
  assert.equal(saved.comments.length, 3)
  assert.equal(saved.comments[2].text, '직접 써 봐')
  assert.equal(saved.comments[2].mine, true)
  assert.equal(saved.comments[2].createdAt, fixedDate.getTime())
  assert.equal(saved.myVote, null)
  assert.deepEqual(voteCounts(saved), { buy: 3, wait: 2 })
})

test('전시회 예시의 기존 득표는 유지하고 개인 참여로 분류하지 않는다', () => {
  for (const data of [fresh(), returningV1()]) {
    const exhibition = trial(data, 'exhibition')
    assert.equal(exhibition.myVote, null)
    assert.deepEqual(voteCounts(exhibition), { buy: 6, wait: 1 })
    assert.equal(addComment(data, 'exhibition', '종료 후 의견').trials.find(t => t.id === 'exhibition'), exhibition)
    assert.deepEqual(voteTrial(data, 'exhibition', 'wait'), data)
  }
})

test('내 재판은 자기 투표와 의견을 막고 다른 사람의 재판은 직접 결정할 수 없다', () => {
  const data = fresh()
  assert.deepEqual(voteTrial(data, 'bag', 'buy'), data)
  assert.deepEqual(addComment(data, 'bag', '의견'), data)
  assert.equal(decideTrial(data, 'headphone', 'bought', 'invalid'), data)
})

test('비공개 전환은 입력을 보존하고 표시를 해제하며 초안에는 상황을 복사하지 않는다', () => {
  const field = { value: '개인 정보', show: true }
  const data = postTrial(fresh(), 'private', {
    title: '가방', price: 79000, category: '패션', worry: '잘 맞을까?', visibility: 'private',
    context: { money: field, income: field, spending: field, emotion: field },
  })
  const context = trial(data, 'private').context
  assert.ok(context)
  for (const item of Object.values(context)) assert.deepEqual(item, { value: field.value, show: false })
  const draft = decideTrial(data, 'private', 'bought', 'private-diary').diaries[0]
  assert.equal(draft.worry, '잘 맞을까?')
  assert.equal(draft.feeling, '')
  for (const key of ['visibility', 'context', 'comments', 'evidence']) assert.equal(key in draft, false)
})

function bagInput(price: number) {
  const hidden = { value: '', show: false }
  return {
    title: '등교 가방', category: '패션', price, worry: '비가 와도 쓸까?', visibility: 'friends',
    context: { money: hidden, income: hidden, spending: hidden, emotion: hidden },
  } as const
}

test('동명 재판을 별개로 저장하고 한 재판에는 한 일기만 연결한다', () => {
  let data = fresh()
  for (const id of ['one', 'two']) {
    data = postTrial(data, id, bagInput(10000))
    data = decideTrial(data, id, 'skipped', 'd-' + id)
    data = saveDiary(data, { ...data.diaries[0], draft: false, feeling: '후련해요' })
  }
  assert.deepEqual(data.diaries.map(d => [d.id, d.trialId]), [['d-two', 'two'], ['d-one', 'one']])
  assert.equal(saveDiary(data, { ...data.diaries[0], id: 'duplicate' }), data)
  assert.equal(computeStats(data).skippedTotal, 20000)
  const next = postTrial(deleteTrial(data, 'one'), 'three', bagInput(12000))
  assert.notEqual(trial(next, 'two').caseNo, trial(next, 'three').caseNo)
  assert.equal(next.diaries[0].trialId, 'two')
  assert.equal(next.diaries[1].trialId, null)
})

test('재판 수정은 초안에만 반영하고 저장한 일기와 회고는 재판 삭제 후에도 보존한다', () => {
  const data = postTrial(fresh(), 'mine', bagInput(10000))
  const decided = decideTrial(data, 'mine', 'bought', 'draft')
  const updated = editTrial(decided, 'mine', { ...bagInput(11000), title: '새 가방', worry: '가벼울까?' })
  const draft = updated.diaries[0]
  assert.equal(draft.price, 11000)
  assert.equal(draft.worry, '가벼울까?')
  assert.equal(draft.date, decided.diaries[0].date)
  const saved = saveDiary(updated, { ...draft, draft: false, worry: '직접 쓴 글', feeling: '설렘', rating: 5 })
  const reviewed = addRetro(saved, 'draft', '가벼웠다')
  const changed = editTrial(reviewed, 'mine', bagInput(15000))
  assert.deepEqual(changed.diaries, reviewed.diaries)
  assert.equal(trial(changed, 'mine').price, 15000)
  const deleted = deleteTrial(changed, 'mine')
  assert.deepEqual(deleted.diaries[0], { ...reviewed.diaries[0], trialId: null })
  assert.equal(computeStats(deleted).spend, 11000)
  assert.equal(deleteTrial(decided, 'mine').diaries.length, 0)
})

test('일기 삭제 후 재판 결정과 직접 남긴 기준만 유지하고 초안 재생성을 막는다', () => {
  const decided = decideTrial(postTrial(fresh(), 'mine', bagInput(10000)), 'mine', 'skipped', 'd')
  const saved = saveDiary(decided, { ...decided.diaries[0], draft: false, feeling: '후련해요' })
  const withCriteria = addCriterion(saved, {
    id: 'q', text: '서랍을 확인했나?', category: '패션', sourceDiaryId: 'd', createdAt: 1,
  })
  const after = restore(JSON.stringify(deleteDiary(withCriteria, 'd')))
  assert.equal(trial(after, 'mine').decision, 'skipped')
  assert.equal(decideTrial(after, 'mine', 'bought', 'new').diaries.length, 0)
  assert.equal(computeStats(after).skippedTotal, 0)
  const memo = memoFor(after, '패션')
  assert.ok(memo?.kind === 'criterion')
  assert.equal(memo.source, undefined)
  assert.equal(memo.criterion.text, '서랍을 확인했나?')
})

test('회고는 날짜순으로 정렬하고 같은 날짜는 입력 순서와 원문을 유지한다', t => {
  t.mock.timers.enable({ apis: ['Date'], now: fixedDate })
  const original = { ...ticket(), feeling: '기대감', worry: '갈까?', retros: [
    { id: 'a', date: '2026-12-31', text: '마지막' },
    { id: 'b', date: '2026-12-29', text: '첫 번째' },
  ] }
  const saved = saveDiary(fresh(), original)
  assert.equal(addRetro(saved, original.id, '   '), saved)
  const next = addRetro(saved, original.id, '두 번째')
  assert.deepEqual(next.diaries[0].retros.map(r => r.text), ['첫 번째', '두 번째', '마지막'])
  assert.deepEqual({ ...next.diaries[0], retros: [] }, { ...original, retros: [] })
  const restored = restore(JSON.stringify(saved))
  assert.equal(restored.diaries[0].retros[0].id, 'b')
})

test('보류 수정 시 평점을 제외하고 예시·다른 사람의 재판은 관리할 수 없다', () => {
  const data = saveDiary(fresh(), { ...ticket(), decision: 'skipped', feeling: '아쉬워요', review: '' })
  assert.equal(data.diaries[0].rating, null)
  assert.equal(computeStats(data).spend, 0)
  for (const id of ['bag', 'headphone', 'exhibition']) {
    assert.equal(editTrial(data, id, bagInput(100)), data)
    assert.equal(deleteTrial(data, id), data)
  }
})

test('전시와 성장 단계는 고유한 저장 일기 수로 결정하며 초안과 회고는 더하지 않는다', () => {
  const data = decideTrial(fresh(), 'bag', 'skipped', 'draft')
  const saved = saveDiary(data, ticket())
  const duplicate = { ...saved, diaries: [...saved.diaries, ticket()] }
  assert.equal(computeStats(duplicate).spend, 12000)
  assert.equal(savedDiaries(duplicate).length, 1)
  const second = saveDiary(duplicate, { ...data.diaries[0], draft: false, feeling: '후련해요' })
  assert.equal(savedDiaries(second).length, 2)
  assert.equal(clerkArt(savedDiaries(addRetro(second, ticket().id, '두 번째 회고')).length), 'wallet')
  const third = saveDiary(second, { ...ticket(), id: 'third' })
  assert.equal(clerkArt(savedDiaries(third).length), 'walletGlasses')
  assert.equal(clerkArt(savedDiaries(deleteDiary(third, 'third')).length), 'wallet')
  assert.deepEqual((['패션', '전자기기', '식비', '취미', '기타'] as const).map(c => artFor('새 물건', c)),
    ['bag', 'headphones', 'cup', 'ticket', 'box'])
})

test('보류를 미평가 구매로 바꿔도 전체 평가 분모와 전시 수는 유지된다', () => {
  const d = decideTrial(returningV1(), 'bag', 'skipped', 'bag-diary')
  const bag = { ...d.diaries[0], draft: false }
  const before = saveDiary(d, { ...bag, feeling: '후련해요' })
  const stats = computeStats(saveDiary(before, { ...bag, decision: 'bought' }))
  assert.deepEqual([stats.spend, stats.skippedTotal, stats.ratedCount, stats.avg, stats.saved.length], [80000, 0, 1, 5, 2])
  assert.equal(stats.byCategory.length, 5)
  assert.deepEqual(stats.byCategory.find(x => x.category === '패션')?.items.map(x => x.id), ['bag-diary'])
  assert.equal(stats.byCategory.find(x => x.category === '패션')?.avg, null)
  assert.equal(stats.byFeeling.length, 0)
})

test('감정은 구매만 묶고 평점별 후기에서 3점과 미평가 및 빈 후기를 제외한다', () => {
  const diaries = [1, 2, 3, 4, 5, null].map((rating, i) => ({
    ...ticket(), id: String(i), rating, feeling: i === 2 ? '  ' : ' 기대 ', review: i === 4 ? '  ' : '좋아요',
  }))
  const stats = computeStats({ ...fresh(), diaries: [...diaries,
    { ...ticket(), id: 'skip', decision: 'skipped', rating: null, feeling: '후련해요' }] })
  assert.equal(stats.avg, 3)
  assert.equal(stats.ratedCount, 5)
  assert.equal(stats.byFeeling.length, 1)
  assert.deepEqual(stats.byFeeling.map(g => [g.feeling, g.count, g.ratedCount, g.avg]), [['기대', 5, 4, 3]])
  assert.deepEqual(stats.highReviews.map(x => x.rating), [4])
  assert.deepEqual(stats.lowReviews.map(x => x.rating), [1, 2])
})

test('기준 수정과 삭제를 반영하고 일기 작성일보다 최신인 회고를 고른다', () => {
  const recent = { ...ticket(), id:'recent', date:'2026-12-29', createdAt: 200, review:'최근 후기' }
  const old = { ...ticket(), createdAt: 100, retros:[
    { id:'retro', text:'더 최근 회고', date:'2026-12-29', createdAt:300 }] }
  const d = { ...fresh(), diaries: [recent, old] }
  const first = { id:'c1', sourceDiaryId:old.id, category:old.category, createdAt:1, text:'첫 기준' }
  assert.equal(addCriterion(d, { ...first, text:'  ' }), d)
  const two = addCriterion(addCriterion(d, first), { ...first, id:'c2', createdAt:2, text:'둘째 기준' })
  const selected = (state:AppData) => {
    const memo = memoFor(state,'취미')
    return memo?.kind === 'criterion' ? memo.criterion.text : memo?.text
  }
  assert.equal(selected(two), '둘째 기준')
  assert.equal(editCriterion(two,'c1','  '),two)
  const edited = restore(JSON.stringify(editCriterion(two,'c1','수정한 기준')))
  assert.equal(selected(edited),'수정한 기준')
  const one = deleteCriterion(edited,'c1')
  assert.equal(selected(one),'둘째 기준')
  const none = deleteCriterion(one,'c2')
  assert.equal(selected(none),'더 최근 회고')
  assert.equal(selected(deleteDiary(none,old.id)),'최근 후기')
  assert.equal(memoFor(none,'패션'),null)
})

test('결정일은 연결 일기의 날짜 수정과 삭제 후에도 유지된다', t => {
  t.mock.timers.enable({ apis: ['Date'], now: fixedDate })
  const decided = decideTrial(fresh(), 'bag', 'skipped', 'bag-diary')
  assert.equal(trial(decided, 'bag').decidedAt, '2026-12-29')
  const diary = { ...decided.diaries[0], draft: false, feeling: '후련해요' }
  t.mock.timers.setTime(fixedDate.getTime() + 3 * 86400000)
  const repeated = decideTrial(decided, 'bag', 'bought', 'again')
  assert.equal(trial(repeated, 'bag').decidedAt, '2026-12-29')
  const moved = saveDiary(decided, { ...diary, date: '2026-11-01', decision: 'bought', feeling: '' })
  assert.equal(moved.diaries[0].date, '2026-11-01')
  assert.equal(trial(moved, 'bag').decision, 'bought')
  assert.equal(trial(moved, 'bag').decidedAt, '2026-12-29')
  const deleted = trial(restore(JSON.stringify(deleteDiary(moved, diary.id))), 'bag')
  assert.equal(deleted.decision, 'bought')
  assert.equal(deleted.decidedAt, '2026-12-29')
})

test('결정일이 없는 기존 기록은 초안을 만든 날로 채우고 알 수 없으면 비워 둔다', t => {
  t.mock.timers.enable({ apis: ['Date'], now: fixedDate })
  const decided = decideTrial(fresh(), 'bag', 'skipped', 'bag-diary')
  const old = {
    ...decided,
    trials: decided.trials.map(({ decidedAt: _, ...rest }) => rest),
    diaries: [{ ...decided.diaries[0], draft: false, date: '2026-11-01' }],
  }
  assert.equal(trial(restore(JSON.stringify(old)), 'bag').decidedAt, '2026-12-29')
  assert.equal(trial(restore(JSON.stringify({ ...old, diaries: [] })), 'bag').decidedAt, undefined)
  assert.equal(trial(restore(JSON.stringify(old)), 'exhibition').decidedAt, undefined)
  const broken = { ...decided, trials: decided.trials.map(x => ({ ...x, decidedAt: 'yesterday' })) }
  assert.throws(() => restore(JSON.stringify(broken)))
})
