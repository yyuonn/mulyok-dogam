import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')
const url = process.env.P8_URL || 'http://localhost:3000'
assert(['localhost', '127.0.0.1'].includes(new URL(url).hostname))
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  const requests = []
  await page.route('**/api/ai/**', route => { requests.push(route.request().url()); return route.abort() })
  const click = name => page.getByText(name, { exact: true }).click()
  const tab = async slot => {
    const other = page.getByText('다른 것 꾸미기', { exact: true })
    if (await other.count()) await other.click()
    await page.locator('#dress-' + slot).click()
  }
  const wear = async id => { await tab(id.split('-')[0]); await item(id).click() }
  const item = id => page.locator(`[data-item="${id}"]`)
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mulyok-dogam:v1')).outfit)
  const worn = slot => page.locator(`[data-clerk] [data-slot=${slot}]`).first().innerHTML()
  await page.goto(url)
  await page.getByText('내 세계 고르기', { exact: true }).click()
  await page.getByText(/로 입장$/).click()
  await page.locator('nav').getByText('재판소').click()
  await click('홈')
  await click('서기 꾸미기')
  // Only the four choices are offered until one is opened.
  assert.deepEqual(await page.locator('main button').allInnerTexts(), ['모자', '안경', '옷', '아무거나 입히기'])
  assert.equal(await page.locator('main [data-clerk]').count(), 1)
  await tab('eyes')
  assert.equal(await page.locator('[data-item]').count(), 6)
  assert(await item('eyes-round').isDisabled())
  for (const slot of ['hat', 'eyes', 'top']) {
    await tab(slot)
    const seen = new Set()
    for (const button of await page.locator(`[data-item^="${slot}-"]:enabled`).all()) {
      await button.click()
      assert.equal(await button.getAttribute('aria-pressed'), 'true')
      seen.add(await worn(slot))
    }
    assert.equal(seen.size, slot === 'eyes' ? 5 : 6)
  }
  await wear('hat-crown')
  await wear('eyes-heart')
  await wear('top-hanbok')
  assert.deepEqual(await saved(), { hat: 'crown', eyes: 'heart', top: 'hanbok' })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360)
  // The dressed tiger and every option stay visible together.
  await page.evaluate(() => scrollTo(0, 0))
  const last = await page.locator('[data-item]').last().boundingBox()
  assert(last.y + last.height <= (await page.locator('nav').boundingBox()).y)
  const look = await worn('hat')
  await page.reload()
  await click('재판소')
  assert.equal(await worn('hat'), look)
  await click('홈')
  assert.equal(await worn('hat'), look)
  await click('서기 꾸미기')
  // A failed save must leave the previous outfit on screen.
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('quota') } })
  await tab('hat')
  await item('hat-beret').click()
  await page.locator('header [role=alert]').waitFor()
  assert.equal(await item('hat-crown').getAttribute('aria-pressed'), 'true')
  await page.reload()
  await click('홈')
  await click('서기 꾸미기')
  await click('아무거나 입히기')
  const random = await saved()
  assert(random.hat !== 'crown' && random.top !== 'hanbok' && !['heart', 'round'].includes(random.eyes))
  await tab('hat')
  await click('처음 모습으로')
  assert.equal(await saved(), undefined)
  assert.deepEqual(requests, [])
  console.log('Dressing, lock, reload, other screens, failed save, shuffle and reset OK')
} finally {
  await browser.close()
}
