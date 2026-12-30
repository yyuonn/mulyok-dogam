import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const url = process.env.P8_URL || 'http://localhost:3000'
assert(['localhost', '127.0.0.1'].includes(new URL(url).hostname))
const browser = await chromium.launch({ channel: 'chrome' })
// The database is replaced by a list in this script, so no real message is written.
async function check(width, world) {
  const page = await browser.newPage({ viewport: { width, height: 740 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  const entries = [{ id: 1, message: '가'.repeat(100), createdAt: '2026-12-30T01:00:00.000Z' }]
  let answer = 200
  const posts = []
  await page.route('**/api/guestbook', async (route) => {
    const req = route.request()
    if (answer >= 400) return route.fulfill({ status: answer, json: { error: 'x' } })
    if (req.method() === 'GET') return route.fulfill({ json: { entries } })
    posts.push(req.postDataJSON())
    await new Promise((r) => setTimeout(r, 150))
    const entry = { id: entries.length + 1, message: req.postDataJSON().message, createdAt: '2026-12-30T02:00:00.000Z' }
    entries.unshift(entry)
    return route.fulfill({ status: 201, json: { entry } })
  })
  const text = (name) => page.getByText(name, { exact: true })
  const send = page.getByRole('button', { name: '익명으로 남기기' })
  const field = page.locator('#guestbook-message')
  const audit = async () => {
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
    const issues = await page.evaluate(async () => {
      const found = (await axe.run()).violations.map((v) => v.id)
      if (document.documentElement.scrollWidth > innerWidth) found.push('overflow')
      return found
    })
    assert.deepEqual(issues, [])
  }
  await page.goto(url)
  await page.getByText('내 세계 고르기', { exact: true }).click()
  await page.getByText(/로 입장$/).click()
  await page.locator('nav').getByText('재판소').click()
  await page.evaluate((w) => {
    const d = JSON.parse(localStorage.getItem('mulyok-dogam:v1'))
    localStorage.setItem('mulyok-dogam:v1', JSON.stringify({ ...d, world: w }))
  }, world)
  await page.reload()
  await text('홈').click()
  const before = await page.evaluate(() => localStorage.getItem('mulyok-dogam:v1'))
  await audit()
  answer = 503
  await text('방명록').click()
  await text('방명록을 불러오지 못했어요.').waitFor()
  answer = 200
  await text('다시 불러오기').click()
  await text('가'.repeat(100)).waitFor()
  await send.click()
  await text('남길 말을 적어 주세요.').waitFor()
  assert(await field.evaluate((el) => el === document.activeElement))
  await field.fill('example.com 구경 오세요')
  await send.click()
  await text('링크는 남길 수 없어요.').waitFor()
  await audit()
  assert.equal(posts.length, 0)
  await field.fill('잘 보고 가요 <b>안녕</b>')
  answer = 429
  await send.click()
  await page.getByText(/방금 글이 올라왔어요/).waitFor()
  assert.equal(await field.inputValue(), '잘 보고 가요 <b>안녕</b>')
  answer = 200
  await send.dblclick()
  await text('방명록에 남겼어요.').waitFor()
  assert.deepEqual(posts, [{ message: '잘 보고 가요 <b>안녕</b>' }])
  assert.equal(await field.count(), 0)
  assert(await page.getByRole('status').evaluate((el) => el === document.activeElement))
  assert.equal(await page.locator('main li').first().locator('p').first().innerText(), '잘 보고 가요 <b>안녕</b>')
  assert.equal(await page.locator('main li').count(), 2)
  await audit()
  if (process.env.CAPTURE_DIR) await page.screenshot({ path: `${process.env.CAPTURE_DIR}/guestbook-${world}-${width}.png` })
  // One message a day per browser, kept across reloads and tabs.
  const open = async (p) => {
    await p.reload()
    await p.getByText('홈', { exact: true }).click()
    await p.locator('main').getByText('방명록', { exact: true }).click()
    await p.getByRole('heading', { name: '최근 글' }).waitFor()
  }
  await open(page)
  await text('오늘은 이미 남겼어요.').waitFor()
  assert.equal(await field.count(), 0)
  await audit()
  const key = 'mulyok-dogam:guestbook-day'
  const day = await page.evaluate((k) => localStorage.getItem(k), key)
  assert.match(day, /^\d{4}-\d{2}-\d{2}$/)
  await page.evaluate((k) => localStorage.setItem(k, '2020-01-01'), key)
  await open(page)
  await field.fill('다음 날의 글')
  await page.evaluate(([k, d]) => localStorage.setItem(k, d), [key, day])
  await send.click()
  await text('오늘은 이미 남겼어요.').waitFor()
  assert.equal(posts.length, 1)
  await page.getByRole('button', { name: '뒤로' }).click()
  assert.equal(await page.evaluate(() => localStorage.getItem('mulyok-dogam:v1')), before)
  await page.locator('main').getByText('방명록', { exact: true }).scrollIntoViewIfNeeded()
  if (process.env.CAPTURE_DIR) await page.screenshot({ path: `${process.env.CAPTURE_DIR}/home-${world}-${width}.png` })
  await page.close()
}
try {
  await Promise.all([check(360, 'museum'), check(390, 'court'), check(430, 'inner')])
  console.log('Guestbook OK')
} finally {
  await browser.close()
}
