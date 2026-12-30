import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')

const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
p.setDefaultTimeout(4000)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const text = (t) => p.getByText(t, { exact: true })
const click = (t) => text(t).click()
const button = (name) => p.getByRole('button', { name, exact: true })
const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('mulyok-dogam:v1')))
const main = p.locator('main')
const noText = async (pattern) => assert.doesNotMatch(await main.innerText(), pattern)
const back = () => button('뒤로').click()
const tie = '제가 와서 더 어려워졌네요.'
const fill = (id, value) => p.fill('#nt-' + id, value)
const firstError = async (id) => {
  await click('재판 올리기')
  assert.equal(await p.evaluate(() => document.activeElement.id), 'nt-' + id)
}
try {
  await p.goto('http://localhost:3000')
  await click('내 세계 고르기')
  await click('욕망 박물관으로 입장')
  await p.locator('nav').getByText('재판소').click()
  await click('의견 2개 보기')
  assert.equal(await p.getByText(/^예시 · 배심원/).count(), 2)
  await p.fill('#comment-headphone', '   ')
  await click('남기기')
  await text('의견을 한 글자 이상 적어 주세요.').waitFor()
  assert.equal((await data()).trials[0].comments.length, 2)
  await p.fill('#comment-headphone', '  안경을 쓰고도 편한지 확인해 봐  ')
  await click('남기기')
  await text('안경을 쓰고도 편한지 확인해 봐').waitFor()
  assert.equal(await main.locator('time').count(), 1)
  assert.equal((await data()).trials[0].myVote, null)
  await back()
  await text('의견 3개 보기').waitFor()
  await click('참여한 재판')
  await text('의견을 남겼어요').waitFor()
  await click('사진전 관람권')
  const review = p.locator('blockquote')
  await p.locator('summary').waitFor()
  assert.equal(await review.isVisible(), false)
  await click('의뢰인 후기 · 예시')
  assert(await review.isVisible())
  await click('의뢰인 후기 · 예시')
  assert.equal(await review.isVisible(), false)
  await noText(/내 표 포함/)
  await back()
  await click('진행 중')
  for (const [vote, buy, wait, quip] of [
    ['조금 더 고민해 봐', 3, 3, true],
    ['조금 더 고민해 봐', 3, 3, true],
    ['사도 좋겠어', 4, 2, false],
    ['조금 더 고민해 봐', 3, 3, false],
  ]) {
    await button(vote).click()
    await main.locator('[aria-label="사도 좋겠어 ' + buy + '표, 조금 더 고민해 봐 ' + wait + '표"]').waitFor()
    assert.equal((await main.innerText()).includes(tie), quip)
  }
  await p.reload()
  await p.locator('nav').getByText('재판소').click()
  await click('참여한 재판')
  await click('무선 헤드폰')
  assert.equal(await button('조금 더 고민해 봐').getAttribute('aria-pressed'), 'true')
  await noText(/어려워졌네요/)
  await back()
  await click('내 재판')
  await click('통학 가방')
  await click('예시 결과 보기')
  await main.locator('[aria-label="사도 좋겠어 2표, 조금 더 고민해 봐 5표"]').waitFor()
  await click('예시 결과 접기')
  await back()
  console.log('투표 전 댓글, 예시 후기, 참여 복원, 득표 및 동점 확인')
  await p.evaluate(() => {
    const key = 'mulyok-dogam:v1'
    const saved = JSON.parse(localStorage.getItem(key))
    saved.criteria.push({
      id: 'private',
      category: '패션',
      sourceDiaryId: 'past',
      text: '나만의 지퍼 기준',
      createdAt: Date.now(),
    })
    localStorage.setItem(key, JSON.stringify(saved))
  })
  await p.reload()
  await p.locator('nav').getByText('재판소').click()
  await click('+ 내 고민 올리기')
  await fill('title', '   ')
  await fill('worry', '   ')
  await firstError('title')
  await fill('title', '새 가방')
  for (const v of ['0', '-10', '1.5', '7,,900']) {
    await fill('price', v)
    await firstError('price')
  }
  await fill('price', '79,000')
  await firstError('category')
  await click('패션')
  await text('나만의 지퍼 기준').waitFor()
  await firstError('worry')
  await fill('worry', '매일 들고 다닐까?')
  assert.equal(await p.locator('[role=switch][aria-checked=false]').count(), 4)
  for (const [key, value] of Object.entries({
    money: '150000',
    income: '400000',
    spending: '비밀 지출',
    emotion: '기대돼요',
  })) {
    await fill('ctx-' + key, value)
  }
  await p.click('#nt-show-emotion')
  for (const visibility of ['친구와 지인', '전체 공개']) {
    await click(visibility)
    await click('친구 화면 열기')
    const modal = p.getByRole('dialog')
    const card = await modal.innerText()
    for (const value of ['새 가방', '79,000원', '패션', '매일 들고 다닐까?', '기대돼요', visibility])
      assert(card.includes(value))
    assert.doesNotMatch(card, /소득|쓸 수 있는 돈|지출|150,?000|400,?000|내 기준|출처|메모|지퍼 기준/)
    assert.deepEqual(await modal.locator('button').allTextContents(), ['닫기'])
    assert.equal(await modal.locator('input,textarea').count(), 0)
    if (process.env.PREVIEW_PATH) await p.screenshot({ path: process.env.PREVIEW_PATH })
    await button('닫기').click()
    await click('수정')
    assert.equal(await p.inputValue('#nt-ctx-income'), '400000')
  }
  await click('비공개')
  assert.equal(await p.locator('[role=switch][aria-checked=false]:disabled').count(), 4)
  await noText(/미리보기|친구 화면 열기/)
  await click('친구와 지인')
  assert.equal(await p.locator('[role=switch][aria-checked=true]').count(), 0)
  await p.click('#nt-show-emotion')
  await click('재판 올리기')
  await text('지금 결정하기').waitFor()
  await noText(/%|기대돼요|비밀 지출/)
  assert.equal(await main.locator('[aria-pressed]').count(), 0)
  const tally = main.locator('[aria-label="사도 좋겠어 0표, 조금 더 고민해 봐 0표"]')
  await tally.waitFor()
  assert.equal(await tally.locator('[style]').count(), 0)
  const trial = (await data()).trials[0]
  assert.deepEqual(
    Object.keys(trial.context).filter((k) => trial.context[k].show),
    ['emotion'],
  )
  console.log('첫 오류 초점, 두 공개 범위의 카드와 비공개 전환 확인')
  await click('지금 결정하기')
  const skip = button('안 샀어요')
  assert.equal((await skip.boundingBox()).width, (await button('샀어요').boundingBox()).width)
  await skip.evaluate((b) => {
    b.click()
    b.click()
  })
  await click('나중에 쓰기')
  await p.reload()
  await p.locator('nav').getByText('재판소').click()
  await click('초안 이어 쓰기')
  assert.equal(await p.inputValue('#diary-worry'), '매일 들고 다닐까?')
  const { diaries } = await data()
  assert.equal(diaries.length, 1)
  const draft = diaries[0]
  assert.equal(draft.trialId, trial.id)
  assert.equal(draft.decision, 'skipped')
  assert.equal(draft.price, 79000)
  for (const key of ['visibility', 'context', 'comments', 'evidence']) assert(!(key in draft))
  await click('다이어리')
  await click('사지 않은 것들의 박물관')
  await text('0원').waitFor()
  await click('다이어리')
  await click('새 가방')
  assert.equal(await p.inputValue('#diary-worry'), draft.worry)
  await p.fill('#diary-worry', '고친 고민')
  await click('후련해요')
  await click('일기 저장하기')
  await text('일기 고쳐 쓰기').waitFor()
  assert.equal((await data()).diaries[0].id, draft.id)
  assert.equal((await data()).diaries[0].worry, '고친 고민')
  await click('재판소')
  await noText(/초안 이어 쓰기/)
  await click('+ 내 고민 올리기')
  await fill('title', '개인 기록')
  await fill('price', '20000')
  await click('취미')
  await fill('worry', '자주 쓸까?')
  await click('비공개')
  await click('혼자 판결하기')
  await text('지금 꼭 필요한 이유가 있어?').waitFor()
  await noText(/미리보기|사도 좋겠어|증거|투표|0표/)
  await button('샀어요').click()
  await click('나중에 쓰기')
  await click('홈')
  await text('지갑 서기의 접수처').waitFor()
  assert.deepEqual(errors, [])
  console.log('0표 중복 결정, 동일 초안 복원·저장, 비공개 구매, 홈 복귀 확인')
} finally {
  await browser.close()
}
