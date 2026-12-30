import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({
  viewport: { width: Number(process.env.VIEWPORT_WIDTH || 360), height: 740 },
})
p.setDefaultTimeout(4000)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('mulyok-dogam:v1')))
const text = (t) => p.getByText(t, { exact: true })
const click = (t) => text(t).click()
const see = (t) => text(t).waitFor()
const button = (t) => p.getByRole('button', { name: t, exact: true })
const back = () => button('뒤로').click()
const fill = (id, v) => p.fill('#' + id, v)
const main = p.locator('main')
const settings = () => button('설정').click()
const requests = []
p.on('request', (req) => {
  if (req.url().includes('/api/ai/')) requests.push(req)
  if (req.url().includes('generativelanguage.googleapis.com')) errors.push('direct request')
})
const count = (n) => assert.equal(requests.length, n)
const ask = '일기 초안 요청'
async function writer() {
  await click('다이어리')
  await click('+ 새 일기')
  await fill('diary-title', '도예 수업')
  await fill('diary-price', '42000')
  await click('취미')
  await click('샀어요')
  await click('4점')
}
async function fits() {
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
}
try {
  await p.goto('http://localhost:3000')
  await click('내 세계 고르기')
  await click('욕망 박물관으로 입장')
  await p.locator('nav').getByText('재판소').click()
  await click('의견 2개 보기')
  assert.doesNotMatch(await main.innerText(), /서기가 의견/)
  await back()
  await settings()
  await see('AI 기능 사용')
  assert.equal(await p.getAttribute('#use-ai', 'aria-checked'), 'false')
  await p.click('#use-ai')
  await p.getByText(/모의 검수/).waitFor()
  await back()
  await click('의견 2개 보기')
  await see('서기가 의견을 정리하려면 댓글이 1개 더 필요해요.')
  await fill('comment-headphone', '미리 착용해 봐요')
  await click('남기기')
  await click('의견 정리 요청')
  await see('테스트 서버에 보낼 내용')
  await fits()
  await click('허용 안 함')
  await click('의견 정리 요청')
  await button('취소').click()
  count(0)
  await click('의견 정리 요청')
  await button('한 번 허용').evaluate((b) => {
    b.click()
    b.click()
  })
  await p.getByText(/^쟁점 ·/).waitFor()
  count(1)
  assert.deepEqual(Object.keys(requests[0].postDataJSON()), ['worry', 'comments'])
  assert.equal(requests[0].postDataJSON().comments.length, 3)
  assert.deepEqual((await data()).settings.permissions, {})
  await button('사도 좋겠어').click()
  await p.getByText(/^쟁점 ·/).waitFor()
  await back()
  await click('의견 3개 보기')
  await click('저장한 결과 보기')
  await fill('comment-headphone', '무게도 확인해요')
  await click('남기기')
  await click('새 의견 반영하기')
  await see('한 번 허용')
  count(1)
  await back()
  await writer()
  await fill('diary-worry', '연락처 010-0000-0000')
  await p.getByText(/요청을 보류했어요/).waitFor()
  assert.equal(await text(ask).count(), 0)
  await fill('diary-worry', '김민수가 사라고 했다')
  await p.getByText(/요청을 보류했어요/).waitFor()
  assert.equal(await text(ask).count(), 0)
  await fill('diary-worry', '강아지가 좋아할까?')
  await text(ask).waitFor()
  count(1)
  const held = await p.evaluate(async () => {
    const body = JSON.stringify({ product: '컵', decision: 'bought', style: '담백', reason: '김민수가 사라고 했다' })
    const headers = { 'content-type': 'application/json', 'x-mulyok-consent': 'approved', 'x-mulyok-mode': 'mock' }
    return (await fetch('/api/ai/diary', { method: 'POST', headers, body })).status
  })
  assert.equal(held, 400)
  requests.pop()
  count(1)
  await fill('diary-worry', '')
  await click('감성')
  await click(ask)
  await see('이 항목 항상 허용')
  await fits()
  if (process.env.CAPTURE_DIR) {
    await text('테스트 서버에 보낼 내용').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await p.waitForTimeout(250)
    await p.screenshot({ path: process.env.CAPTURE_DIR + '/p5.png' })
  }
  count(1)
  await click('이 항목 항상 허용')
  await see('초안 미리보기')
  count(2)
  assert.deepEqual(requests[1].postDataJSON(), { product: '도예 수업', decision: 'bought', style: '감성' })
  assert.equal((await data()).diaries.length, 0)
  await click('유머')
  await see('항상 허용 중 · 전송 내용 확인')
  count(2)
  await click(ask)
  await see('초안 미리보기')
  count(3)
  await fill('diary-review', '직접 쓴 기록')
  await click(ask)
  await see('한 번 허용')
  await button('취소').click()
  await click('일기 저장하기')
  await see('직접 쓴 기록')
  count(3)
  await back()
  await settings()
  await click('허용 철회')
  await see('아직 허용한 항목이 없어요.')
  await back()
  await writer()
  await click(ask)
  await see('한 번 허용')
  count(3)
  await click('이 항목 항상 허용')
  await see('초안 미리보기')
  await back()
  await settings()
  await p.click('#use-ai')
  const saved = await data()
  assert.deepEqual(saved.settings, { aiEnabled: false, permissions: {} })
  assert.equal(saved.aiResults.length, 0)
  assert.equal(saved.diaries[0].review, '직접 쓴 기록')
  count(4)
  await p.click('#use-ai')
  await back()
  await button('홈').click()
  await see('지갑 서기의 접수처')
  assert.equal(await p.locator('h1').innerText(), '물욕도감')
  await writer()
  await click(ask)
  await see('한 번 허용')
  count(4)
  await p.route('**/api/ai/diary', (r) => r.fulfill({ json: { draft: 'invalid' } }), { times: 1 })
  await click('한 번 허용')
  await p.getByText(/응답 형식을 확인할 수 없어요/).waitFor()
  assert.equal(await p.inputValue('#diary-title'), '도예 수업')
  count(5)
  // Hold a valid reply until the user edits the input, deletes the source or resets storage.
  const fixture = await data()
  async function delayed(change) {
    const routePromise = new Promise((resolve) =>
      p.route(
        '**/api/ai/diary',
        (r) => {
          resolve(r)
        },
        { times: 1 },
      ),
    )
    await click(ask)
    await click('한 번 허용')
    const route = await routePromise
    await change()
    await route.fulfill({ json: { decision: 'bought', draft: '늦은 응답'.repeat(35) } })
  }
  await delayed(() => fill('diary-title', '바뀐 제목'))
  await see(ask)
  assert.deepEqual(await data(), fixture)
  for (const operation of ['delete', 'reset']) {
    await p.evaluate((saved) => localStorage.setItem('mulyok-dogam:v1', JSON.stringify(saved)), fixture)
    await p.reload()
    await click('다이어리')
    await click('도예 수업')
    await click('일기 고쳐 쓰기')
    await delayed(() =>
      p.evaluate((op) => {
        const key = 'mulyok-dogam:v1'
        const snapshot = JSON.parse(localStorage.getItem(key))
        if (op === 'delete') localStorage.setItem(key, JSON.stringify({ ...snapshot, diaries: [] }))
        else localStorage.removeItem(key)
      }, operation),
    )
    await p.getByText(/다른 화면에서 기록이 바뀌었어요/).waitFor()
    assert.deepEqual(await data(), operation === 'delete' ? { ...fixture, diaries: [] } : null)
    assert.equal(await text('초안 미리보기').count(), 0)
  }
  count(8)
  await p.evaluate((saved) => {
    const now = new Date()
    saved.diaries = Array.from({ length: 15 }, (_, i) => {
      const month = new Date(Date.UTC(now.getFullYear(), now.getMonth() - (i % 3), 1))
      return {
        ...saved.diaries[0],
        id: 'local-' + i,
        category: '패션',
        date: month.toISOString().slice(0, 10),
      }
    })
    localStorage.setItem('mulyok-dogam:v1', JSON.stringify(saved))
  }, fixture)
  await p.reload()
  await p.locator('nav').getByText('재판소').click()
  await click('내 재판')
  await click('통학 가방')
  await click('증인 요청')
  count(8)
  await click('한 번 허용')
  await see('지난번에 아쉬웠던 점이 이번에는 달라졌나요?')
  count(9)
  const witness = requests[8].postDataJSON()
  assert.equal(witness.candidates.length, 12)
  assert.deepEqual(Object.keys(witness.candidates[0]), ['number', 'decision', 'excerpt'])
  assert.doesNotMatch(requests[8].postData(), /local-|42000|도예 수업/)
  await click('도감')
  await click('소비 기록')
  await click('소비 성향 분석 요청')
  await fits()
  count(9)
  await click('한 번 허용')
  await see('취향 수집가')
  count(10)
  assert.deepEqual(requests[9].postDataJSON().months, [5, 5, 5])
  assert.doesNotMatch(requests[9].postData(), /local-|42000|도예 수업|직접 쓴 기록/)
  assert(requests.every((r) => r.headers()['x-mulyok-mode'] === 'mock'))
  await fits()
  console.log('Delayed replies discarded after edit, deletion and reset. Four mock endpoints verified.')
  await writer()
  await click(ask)
  const before = await data()
  await p.evaluate(() => {
    window.originalWrite = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await click('이 항목 항상 허용')
  await p.getByText(/저장하지 못했어요/).waitFor()
  count(10)
  assert.deepEqual(await data(), before)
  await p.evaluate(() => {
    Storage.prototype.setItem = window.originalWrite
  })
  await p.route('**/api/ai/diary', (r) => r.fulfill({ status: 429, json: { error: 'unavailable' } }), {
    times: 1,
  })
  await click('한 번 허용')
  await p.getByText(/요청 한도에 도달했어요/).waitFor()
  await click('일기 저장하기')
  await see('만족도 4 / 5')
  count(11)
  assert.deepEqual(
    errors.filter((e) => !/^Failed to load resource: .*(400|429)/.test(e)),
    [],
  )
  console.log('P5 consent, request counts, cache, revoke, disable, home and invalid result passed')
} finally {
  await browser.close()
}
