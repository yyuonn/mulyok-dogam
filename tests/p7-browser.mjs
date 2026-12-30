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
const section = p.locator('section[aria-labelledby="monthly-heading"]')
const ask = '소비 성향 분석 요청'
const retry = '소비 성향 다시 분석하기'
const old = '2026년 9월 분석'
const current = p.getByRole('article', { name: '2026년 12월 분석 결과' })
async function shot(name, element = section) {
  await element.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await p.waitForTimeout(200)
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (process.env.CAPTURE_DIR) await p.screenshot({ path: process.env.CAPTURE_DIR + '/p7-' + name + '.png' })
}
async function records() {
  await click('도감')
  await click('소비 기록')
  await see('월별 소비 성향')
}
async function seed(counts, example = 'taste') {
  await p.evaluate(
    ({ counts, example }) => {
      const key = 'mulyok-dogam:v1'
      const d = JSON.parse(localStorage.getItem(key))
      d.aiResults = []
      const make = (start, numbers, style) =>
        numbers.flatMap((n, i) =>
          Array.from({ length: n }, (_, j) => {
            const skip = style === 'wait' || j === 0
            return {
              id: 'local-' + start + '-' + i + '-' + j,
              trialId: null,
              title: '원본 상품 ' + start + '-' + i + '-' + j,
              category: style === 'weak' && j % 2 === 0 ? '식비' : '취미',
              price: 73521,
              date: '2026-' + String(i + start).padStart(2, '0') + '-01',
              decision: skip ? 'skipped' : 'bought',
              worry: '원본 고민',
              body: '공개하지 않는 본문',
              review: '개인 후기',
              retros: [],
              feeling: j === 1 ? '비밀 감정' : '',
              rating: skip || j === 2 ? null : 4,
              createdAt: 100 + i * 10 + j,
              draft: false,
            }
          }),
        )
      d.diaries = [...make(7, [4, 5, 6], 'wait'), ...make(10, counts, example)]
      localStorage.setItem(key, JSON.stringify(d))
    },
    { counts, example },
  )
  await p.reload()
  await records()
}
async function submit(action = ask) {
  await section.getByText(action, { exact: true }).click()
  await see('테스트 서버에 보낼 내용')
  assert.doesNotMatch(await section.innerText(), /원본 상품|개인 후기|원본 고민|비밀 감정|공개하지 않는 본문/)
  await click('한 번 허용')
}
async function setDate(str) {
  await p.clock.setFixedTime(new Date(str + 'T12:00:00Z'))
  await p.evaluate(() => window.dispatchEvent(new Event('focus')))
}
try {
  await setDate('2026-12-20')
  await p.goto('http://localhost:3000')
  await click('내 세계 고르기')
  await click('욕망 박물관으로 입장')
  await p.locator('nav').getByText('재판소').click()
  await settings()
  await p.click('#use-ai')
  await p.getByText(/모의 검수/).waitFor()
  await back()
  await seed([5, 0, 10])
  await see('기록이 없는 달 · 2026년 11월')
  assert.equal(await text(ask).count(), 0)
  await shot('missing')
  await seed([4, 5, 5])
  await see('총 15건까지 1건 더 필요해요.')
  assert.equal(await text(ask).count(), 0)
  await seed([4, 5, 6], 'weak')
  count(0)
  await submit()
  await see('분류 보류')
  assert.equal(await text('취향 수집가').count(), 0)
  count(1)
  await seed([4, 5, 6])
  await setDate('2026-09-20')
  await see('2026.07.01 ~ 2026.09.20')
  await submit()
  await see('지갑 수호자')
  count(2)
  await setDate('2026-12-20')
  await button(old).waitFor()
  await see('2026.10.01 ~ 2026.12.20')
  await button('기간 통계와 원본 일기').click()
  assert.match(await section.innerText(), /구매 12건 · 보류 3건 \(20%\)/)
  assert.match(await section.innerText(), /구매 평가 9건 · 평균 4.0점/)
  assert.match(await section.innerText(), /비밀 감정/)
  await shot('local', section.locator('table'))
  await button('기간 통계와 원본 일기').click()
  await p.route(
    '**/api/ai/analysis',
    (r) =>
      r.fulfill({
        json: {
          type: '취향 수집가',
          title: '금지된 칭호',
          observation: '관찰',
          action: '기록',
          evidence: 'topPurchases',
          value: 300,
        },
      }),
    { times: 1 },
  )
  await submit()
  await p.getByText(/응답 형식을 확인할 수 없어요/).waitFor()
  assert.equal(await text('금지된 칭호').count(), 0)
  await button('기간 통계와 원본 일기').waitFor()
  assert.equal((await data()).aiResults.length, 1)
  await submit()
  await current.waitFor()
  await see('취향 수집가')
  await shot('report', current)
  await current.getByText('분류 기준 보기').click()
  assert.match(await current.innerText(), /전체 구매의 60%/)
  await current.getByText('분류 기준 보기').click()
  count(4)
  const payload = requests[3].postDataJSON()
  assert.deepEqual(payload.months, [4, 5, 6])
  assert.deepEqual(payload.feelings, [{ bought: 3, skipped: 0 }])
  assert.doesNotMatch(
    requests[3].postData(),
    /local-|원본 상품|개인 후기|원본 고민|비밀 감정|공개하지 않는 본문|73521|2026/,
  )
  await button(old).click()
  await see('지갑 수호자')
  await settings()
  await click('소비 마을')
  await click('소비 마을로 입장')
  await see('취향 수집가')
  await p.reload()
  await records()
  await see('취향 수집가')
  count(4)
  await current.getByRole('button', { name: /근거 일기/ }).click()
  await current
    .getByRole('button', { name: /원본 상품/ })
    .first()
    .click()
  await see('공개하지 않는 본문')
  await click('일기 고쳐 쓰기')
  await fill('diary-body', '바뀐 비공개 본문')
  await click('일기 저장하기')
  await see('일기 고쳐 쓰기')
  await back()
  await see(retry)
  assert.equal(await text('취향 수집가').count(), 0)
  await button(old).click()
  await see('지갑 수호자')
  count(4)
  await submit(retry)
  await see('취향 수집가')
  assert.equal((await data()).aiResults.length, 2)
  count(5)
  await setDate('2027-01-01')
  await see('기록이 없는 달 · 2027년 1월')
  await button('2026년 12월 분석').waitFor()
  assert.equal(await text(ask).count(), 0)
  await button('2026년 12월 분석').click()
  await see('취향 수집가')
  await shot('history', text('지난달까지의 분석'))
  await button('홈').click()
  await see('지갑 서기의 접수처')
  count(5)
  assert(requests.every((r) => r.headers()['x-mulyok-mode'] === 'mock'))
  assert.deepEqual(errors, [])
  console.log(
    'P7 eligibility, privacy, fallback, history, world change, source edit, reanalysis, rollover and home passed',
  )
} catch (e) {
  console.log((await main.innerText()).slice(-560), errors)
  throw e
} finally {
  await browser.close()
}
