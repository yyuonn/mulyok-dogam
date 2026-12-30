import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
const errors = []
let p
async function start() {
  p = await b.newPage({ viewport: { width: 390, height: 844 } })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(5000)
  await p.goto('http://localhost:3000')
}
const click = async (t) =>
  p
    .getByText(t, { exact: typeof t === 'string' })
    .first()
    .click()
const body = () => p.locator('body').innerText()
const see = async (t) => {
  await p.getByText(t, { exact: false }).first().waitFor()
  console.log(t)
}
const raw = () => p.evaluate(() => localStorage.getItem('mulyok-dogam:v1'))
const settings = () => p.getByRole('button', { name: '설정', exact: true }).click()
const back = () => p.getByRole('button', { name: '뒤로' }).click()
const fail = () =>
  p.evaluate(() => {
    window.write = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
const recover = () => p.evaluate(() => (Storage.prototype.setItem = window.write))
try {
  await start()
  await see('이 브라우저에만')
  await see('지갑 서기의 접수처')
  assert.equal(await p.locator('nav button').count(), 4)
  assert.equal(await raw(), null)
  await click('내 세계 고르기')
  assert.equal(await p.locator('input[type=radio]').count(), 5)
  await click('물욕 연구소')
  await fail()
  await click('물욕 연구소로 입장')
  await see('지금 기록은')
  assert.equal(await raw(), null)
  await recover()
  await click('물욕 연구소로 입장')
  assert.equal(await p.locator('h1').innerText(), '물욕 연구소')
  assert.deepEqual(await p.locator('nav button').allTextContents(), ['홈', '재판소', '다이어리', '도감'])
  const home = async () => {
    await p.getByRole('button', { name: '홈', exact: true }).click()
    await see('지갑 서기의 접수처')
    assert.equal(await p.locator('h1').innerText(), '물욕도감')
    assert.equal(await p.locator('[data-world]').count(), 0)
  }
  await home()
  for (const world of ['소비 재판소', '물욕 연구소', '소비 마을', '욕망 박물관', '내면세계']) {
    await click('내 세계 고르기')
    await click(world)
    await click(/로 입장$/)
    assert.equal(await p.locator('h1').innerText(), world)
    const saved = await raw()
    await home()
    assert.equal(await raw(), saved)
  }
  await click('투표하기')
  await see('129,000원')
  await p.evaluate(() => document.fonts.ready)
  for (const width of [390, 360, 1440]) {
    await p.setViewportSize({ width, height: width === 360 ? 740 : 844 })
    await p.waitForTimeout(200)
    console.log(
      width,
      await p.getByText('+ 내 고민 올리기').boundingBox(),
      await p.evaluate(() => document.documentElement.scrollWidth),
    )
    const button = await p.getByText('+ 내 고민 올리기').boundingBox()
    const nav = await p.locator('nav').boundingBox()
    assert(button.y + button.height <= nav.y)
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto(p.url())
  // Returning visitors also start at home, with their world kept.
  await see('지갑 서기의 접수처')
  assert.equal(JSON.parse(await raw()).world, 'inner')
  await click('다이어리')
  await click('+ 새 일기')
  await p.fill('#diary-title', '기록 보존 검사')
  await p.fill('#diary-price', '4200')
  await click('취미')
  await click('안 샀어요')
  await click('후련해요')
  const before = await raw()
  await fail()
  await click('일기 저장하기')
  await see('지금 기록은')
  assert.equal(await raw(), before)
  assert.equal(await p.inputValue('#diary-title'), '기록 보존 검사')
  await recover()
  await click('일기 저장하기')
  await see('일기 고쳐 쓰기')
  await click('다이어리')
  await click('+ 새 일기')
  await p.fill('#diary-title', '실패한 두 번째 기록')
  await p.fill('#diary-price', '1200')
  await click('취미')
  await click('안 샀어요')
  await click('후련해요')
  await fail()
  await click('일기 저장하기')
  await see('지금 기록은')
  await click('도감')
  await see('전시 중 1점')
  assert.equal(await p.getByText(/지금 기록은 이 화면을 닫으면/).count(), 0)
  await recover()
  await settings()
  await click('소비 마을')
  await click('소비 마을로 입장')
  await see('전시 중 1점')
  assert.equal(JSON.parse(await raw()).world, 'village')
  await p.evaluate(() => localStorage.setItem('unrelated', 'keep'))
  await settings()
  await p.getByRole('button', { name: '체험 기록 초기화' }).click()
  await click('취소')
  assert.equal(JSON.parse(await raw()).diaries.length, 1)
  await p.getByRole('button', { name: '체험 기록 초기화' }).click()
  await click('모두 지우기')
  await see('지갑 서기의 접수처')
  assert.equal(await raw(), null)
  assert.equal(await p.evaluate(() => localStorage.unrelated), 'keep')
  const fixture = JSON.parse(fs.readFileSync('tests/returning-v1.json', 'utf8'))
  fixture.diaries = Array.from({ length: 30 }, (_, i) => ({
    ...fixture.diaries[0],
    id: 'd' + i,
    title: '티켓 ' + i,
  }))
  await p.evaluate((v) => localStorage.setItem('mulyok-dogam:v1', v), JSON.stringify(fixture))
  await p.reload()
  await click('다이어리')
  await click('샀어요')
  await p.getByText('티켓 18', { exact: true }).evaluate((e) => e.scrollIntoView({ block: 'center' }))
  const y = await p.evaluate(() => scrollY)
  assert(y > 100)
  await click('티켓 18')
  await back()
  await see('최근 일기')
  assert.equal(await p.evaluate(() => scrollY), y)
  assert.equal(await p.locator('input[name=diary-filter]:checked').inputValue(), 'bought')
  console.log('scroll', y)
  const original = await raw()
  await p.addInitScript(() => {
    const get = Storage.prototype.getItem
    Storage.prototype.getItem = function (k) {
      if (k === 'mulyok-dogam:v1') throw new Error('denied')
      return get.call(this, k)
    }
  })
  await p.reload()
  await see('기존 기록을 읽지 못해')
  assert.equal(await p.evaluate(() => localStorage['mulyok-dogam:v1']), original)
  // Unreadable records offer a retry and nothing that could overwrite them.
  await see('다시 읽기')
  assert.equal(await p.locator('nav').count(), 0)
  await start()
  await see('지갑 서기의 접수처')
  assert.deepEqual(errors, [])
} catch (e) {
  console.log((await body()).slice(0, 250))
  throw e
} finally {
  await b.close()
}
