// Picking diary lines as evidence without AI, publishing and withdrawing them. See court-harness.mjs for how to run it.
import assert from 'node:assert/strict'
import { browser, errors, person, rows, send } from './court-harness.mjs'

try {
  const [a, b] = await Promise.all([person(360), person(430, 'inner')])
  const evidence = async () => (await rows())[0].evidence
  const until = async (want) => {
    for (let i = 0; i < 50 && JSON.stringify(await evidence()) !== JSON.stringify(want); i++) await a.p.waitForTimeout(100)
    assert.deepEqual(await evidence(), want)
  }
  const box = (name) => a.p.getByRole('checkbox', { name })
  const confirm = async () => { await a.p.getByRole('button', { name: /^고른 문장 \d+개 증거로 내기$/ }).click(); await a.button('제출 확정').click() }
  const pick = async (line) => { await box(line).check(); await confirm() }
  const line = (excerpt) => [{ title: '지난 가방', excerpt }]

  // Without a diary the section still shows and says what to do.
  await a.post('새 가방', '이번에는 지퍼가 잠길까?')
  await a.text('내 일기를 증거로 내기').waitFor()
  await a.click('일기에서 증거 고르기')
  await a.p.getByText(/아직 증거로 낼 문장이 없어요/).waitFor()

  // A diary with only a body is enough. Lines with contacts, names or amounts are never offered.
  await a.p.evaluate(() => {
    const key = 'mulyok-dogam:v1', data = JSON.parse(localStorage.getItem(key))
    const day = new Date().toISOString().slice(0, 10)
    data.diaries.push({ id: 'old', trialId: null, title: '지난 가방', price: 40000, category: '패션', worry: '', date: day, decision: 'bought', feeling: '', rating: null, review: '', body: '지퍼가 끝까지 안 잠겼다. 김민수가 골라 줬다.\n010-0000-0000으로 물어봤다. 어깨끈은 편했다. ' + '아주 '.repeat(30) + '긴 문장도 끝까지 보인다', draft: false, retros: [], createdAt: Date.now() })
    localStorage.setItem(key, JSON.stringify(data))
  })
  await a.p.reload()
  await a.mine('새 가방')
  await a.click('일기에서 증거 고르기')
  await box('어깨끈은').waitFor()
  assert.deepEqual(await a.p.locator('fieldset label').allInnerTexts(), ['지퍼가 끝까지 안 잠겼다.', '어깨끈은 편했다.', '아주 '.repeat(30) + '긴 문장도 끝까지 보인다'])
  await a.audit('picker')
  await pick('지퍼가 끝까지')
  await a.text('제출한 증거 · 지난 가방').waitFor()
  assert.equal(a.state.posts, 0)

  // The owner sees the line once more before publishing; only the title and that line leave the browser.
  await a.click('모두에게 공개하기')
  await a.p.locator('dialog[open]').getByText('“지퍼가 끝까지 안 잠겼다.”').waitFor()
  await a.audit('evidence-confirm')
  await a.button('공개하기').click()
  await a.text('모두에게 공개 중').first().waitFor()
  assert.deepEqual(await evidence(), line('지퍼가 끝까지 안 잠겼다.'))
  const seen = await (await send('GET')).text()
  assert(!/어깨끈|김민수|0000-0000|40000|"old"/.test(seen))
  await b.live()
  await b.text('증거 · 지난 가방 일기').waitFor()
  await b.text('“지퍼가 끝까지 안 잠겼다.”').waitFor()
  await b.audit('evidence')
  // Others cannot change it.
  const [{ id }] = await rows()
  const other = '22222222-2222-4222-8222-222222222222'
  assert.equal((await send('PATCH', id, JSON.stringify({ evidence: [] }), other)).status, 403)

  // More lines of the same diary are added together without losing votes. Checks survive a reload until confirmed.
  await b.p.getByRole('group', { name: '새 가방 투표' }).getByText('사도 좋겠어').click()
  await b.p.getByText(/✓ 내 표/).waitFor()
  await a.click('일기에서 증거 고르기')
  assert(await box('지퍼가 끝까지').isChecked())
  await box('어깨끈은').check(); await box('긴 문장도').check()
  await a.audit('several')
  assert.equal((await evidence()).length, 1)
  await a.p.reload()
  assert(await box('어깨끈은').isChecked())
  await a.button('고른 문장 3개 증거로 내기').click()
  await a.p.getByText(/누구나 바로 볼 수 있어요/).waitFor()
  await a.audit('several-confirm')
  await a.button('제출 확정').click()
  await until([...line('지퍼가 끝까지 안 잠겼다.'), ...line('어깨끈은 편했다.'), ...line('아주 '.repeat(30) + '긴 문장도 끝까지 보인다')])
  await b.live()
  await b.text('“어깨끈은 편했다.”').waitFor()
  assert.equal(await b.text('증거 · 지난 가방 일기').count(), 1)
  await b.text('증거 · 지난 가방 일기').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 200))
  await b.audit('several-shared')
  // Unchecking takes lines back.
  await a.click('일기에서 증거 고르기')
  await box('지퍼가 끝까지').uncheck(); await box('긴 문장도').uncheck()
  await confirm()
  await until(line('어깨끈은 편했다.'))
  assert.equal(JSON.parse(await (await send('GET')).text()).entries[0].buy, 1)

  // Withdrawn offline: reported, then removed for everyone.
  a.state.down = true
  await a.click('증거 철회')
  await a.p.getByText(/바뀐 증거를 아직 공개하지 못했어요/).waitFor()
  assert.equal((await evidence()).length, 1)
  a.state.down = false
  await a.mine('새 가방')
  await until([])
  await b.live()
  await b.text('“이번에는 지퍼가 잠길까?”').waitFor()
  assert.equal(await b.text('증거 · 지난 가방 일기').count(), 0)

  // Deleting the diary removes what was picked from it.
  await a.click('일기에서 증거 고르기')
  await pick('지퍼가 끝까지')
  await until(line('지퍼가 끝까지 안 잠겼다.'))
  await a.p.locator('nav').getByText('다이어리').click()
  await a.text('지난 가방').first().click()
  await a.click('일기 삭제')
  await a.button('삭제하기').click()
  await until([])

  // Lines confirmed before evidence became public stay private.
  await a.p.evaluate(() => {
    const key = 'mulyok-dogam:v1', data = JSON.parse(localStorage.getItem(key))
    const day = new Date().toISOString().slice(0, 10)
    const diary = (id, title, review) => ({ id, trialId: null, title, price: 1000, category: '패션', worry: '', date: day, decision: 'bought', feeling: '', rating: 3, review, draft: false, retros: [], createdAt: Date.now() })
    data.diaries.push(diary('o1', '예전 지갑', '예전에 고른 문장'), diary('o2', '예전 모자', '새로 고른 문장'))
    const t = data.trials.find((x) => x.title === '새 가방')
    delete t.sharedEvidence
    t.evidence = [{ diaryId: 'o1', title: '예전 지갑', excerpt: '예전에 고른 문장' }]
    localStorage.setItem(key, JSON.stringify(data))
  })
  await a.p.reload()
  await a.mine('새 가방')
  await a.p.getByText(/다른 사람들도 이 고민을 볼 수 있어요/).waitFor()
  await a.p.waitForTimeout(500)
  assert.deepEqual(await evidence(), [])
  await a.click('일기에서 증거 고르기')
  await pick('새로 고른 문장')
  await until([{ title: '예전 모자', excerpt: '새로 고른 문장' }])

  // Evidence can be attached while writing a new trial. It survives leaving the screen and goes along when published.
  await a.court(); await a.click('내 재판'); await a.click('+ 내 고민 올리기')
  await a.p.fill('#nt-title', '새 모자')
  await a.click('일기에서 증거 고르기')
  await box('예전에 고른 문장').check()
  await box('새로 고른 문장').check()
  await a.text('증거 2개를 붙였어요. 아래 공개 카드 미리보기에서 볼 수 있어요.').waitFor()
  await a.audit('attach')
  await box('예전에 고른 문장').uncheck()
  await a.p.getByText(/증거 1개를 붙였어요/).waitFor()
  await a.p.reload()
  await a.p.getByText(/증거 1개를 붙였어요/).waitFor()
  assert.match(await a.p.getByTestId('friend-preview').innerText(), /새로 고른 문장/)
  // A private trial has no evidence.
  await a.click('비공개')
  assert.equal(await a.text('내 일기를 증거로 내기').count(), 0)
  await a.click('전체 공개')
  await a.p.fill('#nt-price', '9000'); await a.p.fill('#nt-worry', '또 살까?'); await a.click('패션')
  await a.click('재판 올리기')
  await a.text('모두에게 공개하기').waitFor()
  assert.deepEqual((await a.data()).trials[0].evidence, [{ diaryId: 'o2', title: '예전 모자', excerpt: '새로 고른 문장' }])
  assert.equal((await rows()).length, 1)
  await a.share()
  await a.text('모두에게 공개 중').first().waitFor()
  assert.deepEqual((await rows()).find((r) => r.title === '새 모자').evidence, [{ title: '예전 모자', excerpt: '새로 고른 문장' }])
  await a.mine('새 가방')

  // After the decision nothing new is added, but the evidence can still be withdrawn.
  await a.click('지금 결정하기'); await a.click('안 샀어요'); await a.click('나중에 쓰기')
  await a.p.getByText('일기에서 증거 고르기').waitFor({ state: 'detached' })
  await a.click('증거 철회')
  await until([])
  assert.equal((await rows())[0].decision, 'skipped')
  assert.deepEqual(errors, [])
  console.log('Shared evidence OK')
} finally {
  await browser.close()
}
