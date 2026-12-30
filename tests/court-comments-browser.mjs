// Comments and reports. See court-harness.mjs for how to run it.
import assert from 'node:assert/strict'
import { browser, db, errors, person, send } from './court-harness.mjs'

const user = (n) => '66666666-6666-4666-8666-' + String(n).padStart(12, '0')
const comments = async () => (await db.query('select message from shared_comments order by created_at')).rows.map((x) => x.message)
const count = async (table) => Number((await db.query(`select count(*) as n from ${table}`)).rows[0].n)
const say = (id, n, message) => send('POST', id + '/comments', JSON.stringify({ message }), user(n))
const report = (id, n, comment = null) => send('POST', id + '/report', JSON.stringify({ comment }), user(n))
const listed = async (key) => (await (await send('GET', '', undefined, key)).json()).entries

try {
  const [a, b, c] = await Promise.all([person(390), person(360, 'inner'), person(430)])
  await a.post('통학 가방', '지퍼가 잠길까?')
  await a.share()
  await a.text('모두에게 공개 중').first().waitFor()
  const ownerKey = await a.p.evaluate(() => localStorage.getItem('mulyok-dogam:court-key'))
  const [{ id }] = await listed()

  // Writing: blocked text stays on the screen, a failure keeps the draft, a double press saves once.
  await b.live()
  await b.button('의견 0개 보기 · 남기기').click()
  await b.text('아직 의견이 없어요.').waitFor()
  const field = b.p.getByLabel('의견 남기기', { exact: true })
  for (const [value, message] of [[' ', '의견을 적어 주세요.'], ['www.example.com', '링크는 남길 수 없어요.']]) {
    await field.fill(value)
    await b.button('남기기').click()
    await b.text(message).waitFor()
  }
  const SAID = '<b>매장</b>에서 직접 메 보고 정해요' + '아'.repeat(90)
  await field.fill(SAID)
  b.state.down = true
  await b.button('남기기').click()
  await b.p.getByText(/의견을 남기지 못했어요/).waitFor()
  assert.equal(await field.inputValue(), SAID)
  assert.deepEqual(await comments(), [])
  b.state.down = false
  await b.button('남기기').dblclick()
  await b.text(SAID).waitFor()
  assert.deepEqual(await comments(), [SAID])
  assert.equal(await field.inputValue(), '')
  await b.audit('comment')

  // The owner and a third person see it, and neither can delete it.
  await a.button('투표와 의견 새로 보기').click()
  await a.button('의견 1개 보기 · 남기기').click()
  await a.text(SAID).waitFor()
  await a.audit('owner-comment')
  assert.equal(await a.text('의견 삭제').count(), 0)
  const [{ id: said }] = (await db.query('select id from shared_comments')).rows
  assert.equal((await send('DELETE', `${id}/comments/${said}`, undefined, ownerKey)).status, 403)
  const raw = await (await send('GET', id + '/comments')).text()
  assert(!raw.includes('hash') && JSON.parse(raw).entries[0].mine === false)

  // Reports: nobody reports their own text, one browser counts once, the third report hides.
  await c.live()
  await c.button('의견 1개 보기 · 남기기').click()
  await c.button('의견 신고').click()
  await c.audit('report')
  c.state.down = true
  await c.button('신고하기').click()
  await c.p.getByText(/신고하지 못했어요/).waitFor()
  c.state.down = false
  await c.button('신고하기').click()
  await c.text('신고했어요.').waitFor()
  assert.equal(await count('shared_reports'), 1)
  assert.equal((await report(id, 1, said)).status, 200)
  assert.equal((await report(id, 1, said)).status, 200)
  assert.equal(await count('shared_reports'), 2)
  assert.equal((await listed())[0].comments, 1)
  assert.equal((await report(id, 2, said)).status, 200)
  assert.equal((await listed())[0].comments, 0)
  await c.live()
  await c.button('의견 0개 보기 · 남기기').click()
  await c.text('아직 의견이 없어요.').waitFor()
  assert.equal(await c.text(SAID).count(), 0)
  // The writer still sees it, marked, until the operator clears it.
  await b.live()
  await b.button('의견 0개 보기 · 남기기').click()
  await b.text('신고가 쌓여 다른 사람에게는 보이지 않아요.').waitFor()
  await db.query('update shared_comments set reviewed = true where id = $1', [said])
  assert.equal((await listed())[0].comments, 1)

  // Deleting one's own comment.
  await b.button('의견 삭제').click()
  b.state.down = true
  await b.button('의견 삭제하기').click()
  await b.p.getByText(/의견을 삭제하지 못했어요/).waitFor()
  b.state.down = false
  await b.button('의견 삭제하기').click()
  await b.text('아직 의견이 없어요.').waitFor()
  assert.deepEqual([await comments(), await count('shared_reports')], [[], 0])

  await a.button('투표와 의견 새로 보기').click()
  await a.text('아직 의견이 없어요.').waitFor()

  // Reporting the trial hides it from everyone but its owner, and stops votes and comments.
  assert.equal((await send('POST', id + '/report', JSON.stringify({ comment: null }), ownerKey)).status, 403)
  await c.live()
  await c.button('고민 신고').click()
  await c.button('신고하기').click()
  await c.text('신고했어요.').waitFor()
  for (const n of [1, 2]) assert.equal((await report(id, n)).status, 200)
  assert.equal((await listed()).length, 0)
  assert.equal((await listed(ownerKey))[0].hidden, true)
  for (const res of [send('PUT', id, JSON.stringify({ vote: 'buy' }), user(9)), say(id, 9, '좋아요'), send('GET', id + '/comments')])
    assert.equal((await res).status, 404)
  await b.live()
  await b.p.getByText(/지금은 공개된 고민이 없어요/).waitFor()
  await a.button('투표와 의견 새로 보기').click()
  await a.p.getByText(/신고가 쌓여 다른 사람에게는 보이지 않아요/).waitFor()
  await a.audit('hidden')
  await db.query('update shared_trials set reviewed = true where id = $1', [id])
  assert.equal((await listed()).length, 1)

  // A comment that arrives after the decision is refused, and the screen catches up.
  await b.live()
  await b.button('의견 0개 보기 · 남기기').click()
  await b.p.getByLabel('의견 남기기', { exact: true }).fill('늦은 의견')
  await a.click('지금 결정하기'); await a.click('안 샀어요'); await a.click('나중에 쓰기')
  for (let n = 0; n < 50 && !(await listed())[0].decision; n++) await new Promise((x) => setTimeout(x, 50))
  await b.button('남기기').click()
  await b.p.getByText(/의견을 받지 않는 고민이에요/).waitFor()
  await b.text('보류').waitFor()
  assert.deepEqual(await comments(), [])
  assert.equal((await say(id, 3, '늦은 의견')).status, 409)

  // Limits: 30 comments a day per browser, 30 a minute in all, 20 reports a day per browser.
  const post = async (n) => (await (await send('POST', '', JSON.stringify({ title: '물건 ' + n, price: 1, category: '기타', worry: '살까?' }), user(n))).json()).entry.id
  const other = await post(20)
  assert.equal((await say(other, 1, '같은 말')).status, 201)
  assert.equal((await say(other, 1, '같은 말')).status, 201)
  assert.equal(await count('shared_comments'), 1)
  const [{ id: same }] = (await db.query('select id from shared_comments')).rows
  assert.equal((await report(id, 5, same)).status, 404)
  await db.exec("update shared_comments set created_at = now() - interval '2 hours'")
  const old = (n) => db.query("insert into shared_comments (trial_id, author_hash, message, created_at) select trial_id, author_hash, 'm' || g, now() - interval '1 hour' from shared_comments, generate_series(1, $1::int) g", [n])
  await old(29)
  assert.equal((await say(other, 1, '서른한 번째')).status, 429)
  assert.equal((await say(other, 2, '다른 사람')).status, 201)
  await db.exec("update shared_comments set created_at = now() where message like 'm%'")
  assert.equal((await say(other, 3, '너무 빨라요')).status, 429)
  const targets = (await db.query("select id from shared_comments where message like 'm%' limit 21")).rows
  const statuses = []
  for (const t of targets) statuses.push((await report(other, 7, t.id)).status)
  assert.deepEqual([statuses.filter((x) => x === 200).length, statuses.at(-1)], [20, 429])

  // Deleting a trial takes its comments and reports along.
  assert.equal((await send('DELETE', other, undefined, user(20))).status, 200)
  assert.deepEqual([await count('shared_comments'), await db.query("select 1 from shared_reports where comment_id is not null").then((r) => r.rows.length)], [0, 0])
  assert.deepEqual(errors, [])
  console.log('Shared comments OK')
} finally {
  await browser.close()
}
