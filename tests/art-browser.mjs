import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')
const url = process.env.P8_URL || 'http://localhost:3000'
assert(['localhost', '127.0.0.1'].includes(new URL(url).hostname))
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  const click = (name) => page.getByText(name, { exact: true }).first().click()
  const gone = (name) => page.getByText(name).waitFor({ state: 'detached' })
  await page.goto(url)
  await page.getByText('내 세계 고르기', { exact: true }).click()
  await page.getByText(/로 입장$/).click()
  await page.locator('nav').getByText('재판소').click()

  // A flagged field clears as soon as it is right, and returns if it is emptied again.
  await click('+ 내 고민 올리기')
  await click('재판 올리기')
  const titleError = '상품명을 적어 주세요. 공백만으로는 올릴 수 없어요.'
  await page.getByText(titleError).waitFor()
  await page.fill('#nt-title', '새 가방')
  await gone(titleError)
  assert.equal(await page.getAttribute('#nt-title', 'aria-invalid'), 'false')
  await page.getByText('분야를 골라 주세요.').waitFor()
  await click('패션')
  await gone('분야를 골라 주세요.')
  await page.fill('#nt-title', '  ')
  await page.getByText(titleError).waitFor()

  // Untouched parts of the diary form are not flagged before they are submitted.
  await click('다이어리')
  await click('+ 새 일기')
  await click('일기 저장하기')
  await page.fill('#diary-title', '그림 도구')
  await gone('상품명을 적어 주세요.')
  await page.fill('#diary-price', '18000')
  await gone('금액은 1원 이상의 숫자로 적어 주세요.')
  await click('취미')
  await click('샀어요')
  assert.equal(await page.getByText('만족도를 고르거나 나중에 평가를 눌러 주세요.').count(), 0)
  await click('4점')
  await click('일기 저장하기')
  await page.getByText('일기 고쳐 쓰기').waitFor()
  await click('회고 남기기')
  await page.getByText('회고를 한 줄 이상 적어 주세요.').waitFor()
  await page.fill('#retro-input', '자주 쓴다')
  await gone('회고를 한 줄 이상 적어 주세요.')

  await click('다이어리')
  await click('+ 새 일기')
  await page.fill('#diary-title', '전시 티켓')
  await page.fill('#diary-price', '12000')
  await click('취미')
  await click('샀어요')
  await click('5점')
  await click('일기 저장하기')
  await page.getByText('일기 고쳐 쓰기').waitFor()
  await click('도감')
  await click('내 공간')
  assert.deepEqual(
    (await page.locator('main ul [data-art]').evaluateAll((all) => all.map((a) => a.dataset.art))).sort(),
    ['paint', 'ticket'],
  )

  for (const id of ['court', 'lab', 'village', 'museum', 'inner']) {
    await page.evaluate((world) => {
      const key = 'mulyok-dogam:v1'
      localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), world }))
    }, id)
    await page.reload()
    await click('홈')
    await click('내 세계 고르기')
    const enter = page.getByText(/로 입장$/)
    if (await enter.count()) await enter.click()
    await page.locator(`[data-scene=${id}]`).waitFor()
    assert.equal(await page.locator('main pre').count(), 0)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  console.log('live form errors, item art and world scenes passed')
} finally {
  await browser.close()
}
