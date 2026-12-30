// Unsaved writing survives leaving the screen and reloading, and disappears only when saved or reset. See court-harness.mjs.
import assert from 'node:assert/strict'
import { browser, db, errors, person, send } from './court-harness.mjs'

try {
  const a = await person(360)
  const { p } = a
  // Clicked by position, because a locator click may scroll the page first.
  const settings = async () => { const box = await p.getByRole('button', { name: '설정', exact: true }).boundingBox(); await p.mouse.click(box.x + 20, box.y + 20); await a.text('세계 바꾸기').waitFor() }
  const drafts = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('mulyok-dogam:draft:')))
  const nav = (t) => p.locator('nav').getByText(t).click()
  const openNew = async () => { await a.court(); await a.click('내 재판'); await a.click('+ 내 고민 올리기') }

  // A new trial: settings and back, another tab, then a reload.
  await openNew()
  assert.equal(await a.button('초기화').count(), 0)
  await p.fill('#nt-title', '새 등교 가방')
  await p.fill('#nt-price', '68000')
  await a.click('패션')
  await p.fill('#nt-worry', '지퍼가 잠길까?')
  await p.fill('#nt-ctx-emotion', '설레요')
  await a.click('전체 공개')
  const filled = async () => {
    await p.waitForSelector('#nt-title')
    assert.deepEqual(await p.evaluate(() => ['title', 'price', 'worry', 'ctx-emotion'].map((k) => document.getElementById('nt-' + k).value)), ['새 등교 가방', '68000', '지퍼가 잠길까?', '설레요'])
    assert(await p.getByRole('radio', { name: '패션' }).isChecked())
    assert(await p.getByRole('radio', { name: /전체 공개/ }).isChecked())
  }
  await settings()
  await p.getByRole('button', { name: '뒤로' }).click()
  await filled()
  await nav('도감')
  await openNew()
  await filled()
  // A reload stays on the form, and going back still works.
  await p.fill('#nt-worry', '지퍼가 잠길까?')
  const at = await p.evaluate(() => scrollY)
  await p.reload()
  await filled()
  await p.waitForFunction((y) => Math.abs(scrollY - y) < 5, at)
  await p.getByRole('button', { name: '뒤로' }).click()
  await a.text('+ 내 고민 올리기').first().waitFor()
  assert.equal(await p.getByRole('tab', { name: '내 재판' }).getAttribute('aria-selected'), 'true')
  // So does leaving for another page and coming back.
  await openNew()
  await filled()
  const site = p.url()
  await p.goto('about:blank')
  await p.goBack()
  await filled()
  // Opening the site anew starts at home.
  await p.goto(site)
  await a.text('지갑 서기의 접수처').waitFor()
  await openNew()
  await filled()
  await a.button('초기화').scrollIntoViewIfNeeded()
  await a.audit('draft')

  // Reset asks first.
  await a.button('초기화').click()
  await a.audit('draft-reset')
  await a.button('계속 쓰기').click()
  await filled()
  await a.button('초기화').click()
  await a.button('모두 지우기').click()
  assert.equal(await p.inputValue('#nt-title'), '')
  await p.waitForFunction(() => scrollY === 0)
  assert(!(await p.getByRole('radio', { name: '패션' }).isChecked()))
  assert.deepEqual(await drafts(), [])

  // Saving removes the draft, and the next form starts empty.
  await a.post('책상', '방에 들어갈까?')
  await a.text('재판 수정').waitFor()
  assert.deepEqual(await drafts(), [])

  // Editing keeps its own draft and leaves the saved trial alone.
  await a.click('재판 수정')
  await p.fill('#nt-worry', '서랍도 필요할까?')
  await settings()
  assert.equal((await a.data()).trials[0].worry, '방에 들어갈까?')
  await openNew()
  assert.equal(await p.inputValue('#nt-worry'), '')
  await a.mine('책상')
  await a.click('재판 수정')
  assert.equal(await p.inputValue('#nt-worry'), '서랍도 필요할까?')
  await a.click('수정 저장하기')
  await a.text('재판 수정').waitFor()
  assert.equal((await a.data()).trials[0].worry, '서랍도 필요할까?')
  assert.deepEqual(await drafts(), [])

  // A diary, its retro and a criterion.
  await nav('다이어리')
  await p.getByRole('button', { name: /일기 쓰기|새 일기|첫 일기/ }).first().click()
  await p.fill('#diary-title', '지난 가방')
  await p.fill('#diary-price', '40000')
  await a.click('패션'); await a.click('샀어요'); await a.click('4점')
  await p.fill('#diary-body', '어깨끈은 편했다.')
  await settings()
  await p.reload()
  await a.text('세계 바꾸기').waitFor()
  await nav('다이어리')
  await p.getByRole('button', { name: /일기 쓰기|새 일기|첫 일기/ }).first().click()
  assert.equal(await p.inputValue('#diary-body'), '어깨끈은 편했다.')
  assert(await p.getByRole('radio', { name: '4점' }).isChecked())
  await a.click('일기 저장하기')
  await a.text('일기 고쳐 쓰기').waitFor()
  assert.equal((await a.data()).diaries[0].rating, 4)
  assert.deepEqual(await drafts(), [])
  await p.fill('#retro-input', '아직 잘 쓴다')
  await a.click('내 기준으로 남기기')
  await p.fill('#criterion-text', '지퍼 먼저 보기')
  await settings()
  await p.getByRole('button', { name: '뒤로' }).click()
  assert.equal(await p.inputValue('#criterion-text'), '지퍼 먼저 보기')
  await p.getByRole('button', { name: '뒤로' }).click()
  assert.equal(await p.inputValue('#retro-input'), '아직 잘 쓴다')
  assert.equal((await drafts()).length, 2)

  // Deleting the record removes the writing attached to it.
  await a.click('일기 삭제')
  await a.button('삭제하기').click()
  await p.waitForFunction(() => !Object.keys(localStorage).some((k) => k.startsWith('mulyok-dogam:draft:')))

  // Comments in the court: on an example trial, and on another person's trial.
  const back = () => p.getByRole('button', { name: '뒤로' }).click()
  await a.court(); await a.click('진행 중')
  await p.getByRole('button', { name: /^의견 \d+개 보기$/ }).first().click()
  const example = p.getByLabel('내 의견 달기')
  await example.fill('매장에서 써 보기')
  await settings(); await back()
  assert.equal(await example.inputValue(), '매장에서 써 보기')
  await a.button('남기기').click()
  assert.equal(await example.inputValue(), '')
  const owner = '77777777-7777-4777-8777-777777777777'
  assert.equal((await send('POST', '', JSON.stringify({ title: '남의 책상', price: 9000, category: '기타', worry: '살까?' }), owner)).status, 201)
  await a.live()
  await a.button('의견 0개 보기 · 남기기').click()
  const shared = p.getByLabel('의견 남기기', { exact: true })
  await shared.fill('크기부터 재 보세요')
  const place = await p.evaluate(() => scrollY)
  assert(place > 100)
  await settings(); await back()
  await shared.waitFor()
  assert.equal(await shared.inputValue(), '크기부터 재 보세요')
  await p.waitForFunction((y) => Math.abs(scrollY - y) < 60, place)
  await p.reload()
  await shared.waitFor()
  assert.equal(await shared.inputValue(), '크기부터 재 보세요')
  await a.button('남기기').click()
  await a.text('크기부터 재 보세요').waitFor()
  assert.equal(await shared.inputValue(), '')
  assert.deepEqual(await drafts(), [])

  // Full storage does not break writing, and says so.
  await openNew()
  await p.evaluate(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) { if (k.startsWith('mulyok-dogam:draft:')) throw new DOMException('full', 'QuotaExceededError'); set.call(this, k, v) }
  })
  await p.fill('#nt-title', '의자')
  await a.p.getByText(/자동으로 남기지 못했어요/).waitFor()
  assert.equal(await p.inputValue('#nt-title'), '의자')
  assert.deepEqual(errors, [])
  console.log('Drafts OK')
} finally {
  await browser.close()
  await db.close()
}
