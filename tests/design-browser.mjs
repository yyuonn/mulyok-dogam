import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')
const url = process.env.P8_URL || 'http://localhost:3000'
assert(['localhost', '127.0.0.1'].includes(new URL(url).hostname))
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  const requests = []
  await page.route('**/api/ai/**', route => {
    requests.push(route.request().url())
    return route.abort()
  })
  const text = name => page.getByText(name, { exact: true })
  const click = name => text(name).click()
  const snapshot = async name => {
    if (!process.env.CAPTURE_DIR) return
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, img => img.decode()))
    })
    await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + name + '.png' })
  }
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('mulyok-dogam:v1')).diaries[0])
  const face = mood => page.getByRole('button', { name: mood + ' 스티커', exact: true })
  await page.goto(url)
  await click('내 세계 고르기')
  await text('소비 재판소').click()
  await click('소비 재판소로 입장')
  await page.locator('nav').getByText('재판소').click()
  await text('무선 헤드폰').waitFor()
  await snapshot('court')
  await click('홈')
  await text('지갑 서기의 접수처').waitFor()
  await snapshot('home')
  await click('다이어리')
  await click('+ 새 일기')
  await page.fill('#diary-title', '봄날의 전시 티켓')
  await page.fill('#diary-price', '12000')
  await click('취미')
  await click('샀어요')
  await click('5점')
  await page.fill('#diary-emotion', '두근두근')
  await page.fill('#diary-review', '창가에 앉아 좋아하는 그림을 한참 봤다.')
  assert.equal(await page.locator('fieldset [aria-pressed=true]').count(), 0)
  for (const name of ['웃음', '울음', '고민', '놀람', '평온', '설렘']) {
    await face(name).click()
    assert.equal(await face(name).getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('fieldset [aria-pressed=true]').count(), 1)
  }
  const drawn = new Set()
  for (const name of ['강아지', '토끼', '사람', '남자', '여자', '고양이']) {
    await click(name)
    drawn.add(await face('설렘').innerHTML())
    assert.equal(await face('설렘').getAttribute('aria-pressed'), 'true')
  }
  // Choosing a person starts with the woman, so that pair draws the same face.
  assert.equal(drawn.size, 5)
  assert.equal(await page.locator('input[name=sticker-person]').count(), 0)
  await click('강아지')
  await face('설렘').evaluate(el => el.scrollIntoView({ block: 'center' }))
  await snapshot('diary')
  await click('일기 저장하기')
  await text('일기 고쳐 쓰기').waitFor()
  assert.equal((await saved()).sticker, 'love')
  assert.equal((await saved()).stickerFace, 'dog')
  assert.equal((await saved()).feeling, '두근두근')
  await page.reload()
  await click('다이어리')
  await page.locator('[data-face=dog][aria-label="설렘 스티커"]').waitFor()
  // The next diary starts with the last character used.
  await click('+ 새 일기')
  assert(await page.locator('input[name=sticker-face][value=dog]').isChecked())
  await page.getByRole('button', { name: '뒤로' }).click()
  await click('봄날의 전시 티켓')
  await page.getByRole('img', { name: '설렘 스티커' }).waitFor()
  await click('일기 고쳐 쓰기')
  assert.equal(await face('설렘').getAttribute('aria-pressed'), 'true')
  await click('안 샀어요')
  await click('아직 고민돼요')
  await face('고민').click()
  await click('일기 저장하기')
  await text('일기 고쳐 쓰기').waitFor()
  assert.equal((await saved()).sticker, 'think')
  await click('일기 고쳐 쓰기')
  await face('고민').click()
  await click('일기 저장하기')
  await text('일기 고쳐 쓰기').waitFor()
  assert.equal((await saved()).sticker, undefined)
  assert.equal((await saved()).stickerFace, undefined)
  assert.equal((await saved()).feeling, '아직 고민돼요')
  assert.deepEqual(requests, [])
  console.log('Six stickers, five characters, save, reload, list, detail, edit and deselect OK')
} finally {
  await browser.close()
}
