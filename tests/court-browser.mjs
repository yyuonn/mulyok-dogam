// Two browsers share trials through the real server code and SQL, on an in-memory Postgres (PGlite).
// Needs `npm test` first (dist) and a server started with any DATABASE_URL; its own database is never called.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const { PGlite } = require('@electric-sql/pglite')
const { courtStore } = require('../dist/lib/court/database.js')
const api = require('../dist/lib/court/server.js')
const url = process.env.COURT_URL || 'http://127.0.0.1:3105'
assert(['localhost', '127.0.0.1'].includes(new URL(url).hostname))

const db = new PGlite()
const ddl = readFileSync(new URL('../db/court.sql', import.meta.url), 'utf8')
await db.exec(ddl)
await db.exec(ddl)
const store = courtStore(async (strings, ...values) => (await db.sql(strings, ...values)).rows)
const rows = async () => (await db.query('select * from shared_trials order by created_at')).rows
const send = (method, id, body, key) => {
  const req = new Request(url + '/api/court', {
    method,
    headers: { host: new URL(url).host, origin: url, 'content-type': 'application/json', ...(key && { 'x-mulyok-key': key }) },
    body: body === undefined ? undefined : body,
  })
  return method === 'GET' ? api.listShared(store, req)
    : method === 'POST' ? api.publishShared(store, req)
      : method === 'PATCH' ? api.decideShared(store, req, id) : api.removeShared(store, req, id)
}

const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
async function person(width, world) {
  const context = await browser.newContext({ viewport: { width, height: 740 }, reducedMotion: 'reduce' })
  const p = await context.newPage()
  p.setDefaultTimeout(5000)
  p.on('pageerror', (e) => errors.push(e.message))
  const state = { down: false, posts: 0 }
  await p.route('**/api/court**', async (route) => {
    const r = route.request()
    if (r.method() === 'POST') state.posts++
    if (state.down) return route.abort()
    const id = new URL(r.url()).pathname.split('/')[3]
    const res = await send(r.method(), id, r.postData() ?? undefined, r.headers()['x-mulyok-key'])
    await new Promise((x) => setTimeout(x, 60))
    return route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() })
  })
  const text = (t) => p.getByText(t, { exact: true })
  const me = {
    p, state, text,
    click: (t) => text(t).click(),
    button: (t) => p.getByRole('button', { name: t, exact: true }),
    data: () => p.evaluate(() => JSON.parse(localStorage.getItem('mulyok-dogam:v1'))),
    court: async () => { await p.locator('nav').getByText('홈').click(); await p.locator('nav').getByText('재판소').click() },
    mine: async (title) => { await me.court(); await me.click('내 재판'); await text(title).click() },
    live: async () => { await me.court(); await me.click('진행 중'); await p.locator('#shared-h').waitFor() },
    audit: async (label) => {
      await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
      const issues = await p.evaluate(async () => {
        const found = (await axe.run()).violations.map((v) => v.id)
        if (document.documentElement.scrollWidth > innerWidth) found.push('overflow')
        return found
      })
      assert.deepEqual(issues, [], label)
      if (['list', 'closed'].includes(label)) await p.locator('#shared-h').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 70))
      if (process.env.CAPTURE_DIR) await p.screenshot({ path: `${process.env.CAPTURE_DIR}/court-${label}-${width}.png` })
    },
    post: async (title, worry, scope = '전체 공개') => {
      await me.court(); await me.click('내 재판'); await me.click('+ 내 고민 올리기')
      await p.fill('#nt-title', title); await p.fill('#nt-price', '9007199254740991'); await me.click('패션')
      await p.fill('#nt-worry', worry); await me.click(scope); await me.click(scope === '비공개' ? '혼자 판결하기' : '재판 올리기')
      await text('지금 결정하기').or(text('안 샀어요')).first().waitFor()
    },
    share: async () => { await me.click('모두에게 공개하기'); await me.button('공개하기').click() },
  }
  await p.goto(url)
  await p.getByText(/로 입장$/).click()
  if (world) {
    await p.evaluate((w) => { const k = 'mulyok-dogam:v1', d = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({ ...d, world: w })) }, world)
    await p.reload()
  }
  return me
}

try {
  const [a, b] = await Promise.all([person(360), person(430, 'inner')])
  const TITLE = '아주긴이름의통학가방'.repeat(4)
  await a.live()
  await a.p.getByText(/지금은 공개된 고민이 없어요/).waitFor()

  // Nothing is published until the owner confirms, whatever the visibility.
  await a.post('비밀 물건', '혼자 고민', '비공개')
  assert.equal(await a.text('모두에게 공개하기').count(), 0)
  await a.post(TITLE, '텀블러를 넣어도 지퍼가 잠길까?')
  assert.deepEqual(await rows(), [])
  await a.click('모두에게 공개하기')
  await a.audit('confirm')
  await a.button('돌아가기').click()
  assert.equal(a.state.posts, 0)

  // A lost connection publishes nothing and can be tried again. A double click publishes once.
  a.state.down = true
  await a.share()
  await a.p.getByText(/공개하지 못했어요/).waitFor()
  assert.equal((await a.data()).trials[0].sharedId, undefined)
  a.state.down = false
  await a.button('공개하기').dblclick()
  await a.text('모두에게 공개 중').first().waitFor()
  await a.audit('shared')
  assert.equal(a.state.posts, 2)
  assert(await a.button('재판 수정').isDisabled())
  let [row, ...rest] = await rows()
  assert.equal(rest.length, 0)
  assert.deepEqual(Object.keys(row).sort(), ['category', 'created_at', 'decision', 'id', 'owner_hash', 'price', 'title', 'worry'])
  const key = await a.p.evaluate(() => localStorage.getItem('mulyok-dogam:court-key'))
  assert(key && row.owner_hash !== key)

  // The other browser sees it, cannot manage it, and cannot change it through the API.
  await b.live()
  await b.text(TITLE).waitFor()
  await b.text('익명').waitFor()
  assert.equal(await b.text('내 재판 열기').count() + await b.text('공개한 고민 삭제').count(), 0)
  await b.audit('list')
  const other = '22222222-2222-4222-8222-222222222222'
  assert.equal((await send('DELETE', row.id, undefined, other)).status, 403)
  assert.equal((await send('PATCH', row.id, JSON.stringify({ decision: 'bought' }), other)).status, 403)
  const seen = await (await send('GET')).text()
  assert(!seen.includes(row.owner_hash) && !seen.includes('owner') && JSON.parse(seen).entries[0].price === 9007199254740991)

  // A decision made offline is sent later.
  a.state.down = true
  await a.click('지금 결정하기'); await a.click('안 샀어요'); await a.click('나중에 쓰기')
  await a.p.getByText(/결정을 아직 공개하지 못했어요/).waitFor()
  a.state.down = false
  await a.mine(TITLE)
  await a.p.getByText(/다른 사람들도 이 고민을 볼 수 있어요/).waitFor()
  assert.equal((await rows())[0].decision, 'skipped')
  await b.live()
  await b.text('결정이 끝난 고민').waitFor()
  await b.text('보류').waitFor()
  await b.audit('closed')

  // Deleting the trial deletes the public copy. If that fails, the trial stays.
  a.state.down = true
  await a.click('재판 삭제')
  await a.text('모두에게 공개한 고민도 재판소에서 함께 삭제돼요.').waitFor()
  await a.button('삭제하기').click()
  await a.p.getByText(/지우지 못해 재판을 남겨 뒀어요/).waitFor()
  assert.equal((await rows()).length, 1)
  assert((await a.data()).trials.some((t) => t.title === TITLE))
  a.state.down = false
  await a.button('삭제하기').click()
  await a.text('+ 내 고민 올리기').first().waitFor()
  assert.deepEqual(await rows(), [])
  assert(!(await a.data()).trials.some((t) => t.title === TITLE))
  await b.live()
  await b.p.getByText(/지금은 공개된 고민이 없어요/).waitFor()

  // Blocked text, withdrawing, then editing again.
  await a.post('의자', '010-0000-0000으로 알려 줘')
  await a.share()
  await a.p.getByText(/연락처나 이름으로 보이는 내용은 빼 주세요/).waitFor()
  await a.button('돌아가기').click()
  assert.deepEqual(await rows(), [])
  await a.post('책상', '방에 들어갈까?')
  await a.share()
  await a.button('공개 취소').click()
  await a.button('공개 취소하기').click()
  await a.text('모두에게 공개하기').waitFor()
  assert.deepEqual(await rows(), [])
  assert(!(await a.button('재판 수정').isDisabled()))

  // After a reset that keeps the published trial, this browser can still delete it from the list.
  await a.share()
  await a.text('모두에게 공개 중').first().waitFor()
  const reset = async () => { await a.button('설정').click(); await a.button('체험 기록 초기화').click() }
  await reset()
  await a.p.locator('#reset-shared').click()
  await a.audit('reset')
  await a.button('모두 지우기').click()
  await a.p.getByText(/로 입장$/).click()
  await a.live()
  await a.click('공개한 고민 삭제')
  await a.button('삭제하기').click()
  await a.p.getByText(/지금은 공개된 고민이 없어요/).waitFor()
  assert.deepEqual(await rows(), [])

  // The default reset deletes the published trial, and stops if it cannot.
  await a.post('조명', '밝기가 맞을까?')
  await a.share()
  await a.text('모두에게 공개 중').first().waitFor()
  await reset()
  a.state.down = true
  await a.button('모두 지우기').click()
  await a.p.getByText(/초기화를 멈췄어요/).waitFor()
  assert((await a.data()).trials.some((t) => t.title === '조명'))
  a.state.down = false
  await a.button('모두 지우기').click()
  await a.p.getByText(/로 입장$/).waitFor()
  assert.deepEqual(await rows(), [])

  // A repeated request returns the same trial. Five a day per browser, twenty a minute in all.
  await db.exec('delete from shared_trials')
  const body = (n) => JSON.stringify({ title: '물건 ' + n, price: 1, category: '기타', worry: '살까?' })
  const user = (n) => '44444444-4444-4444-8444-' + String(n).padStart(12, '0')
  const publish = async (n, u) => (await send('POST', '', body(n), user(u)))
  const first = (await (await publish(0, 0)).json()).entry.id
  assert.equal((await (await publish(0, 0)).json()).entry.id, first)
  const day = []
  for (let n = 1; n <= 5; n++) day.push((await publish(n, 0)).status)
  assert.deepEqual(day, [201, 201, 201, 201, 429])
  const all = []
  for (let n = 1; n <= 16; n++) all.push((await publish(n, n)).status)
  assert.deepEqual([all.filter((s) => s === 201).length, all.at(-1)], [15, 429])
  // The table itself refuses what the server should never send.
  for (const bad of ["'', 1, '패션', '살까?'", "'가방', 0, '패션', '살까?'", "'가방', 1, '차', '살까?'", `'가방', 1, '패션', '${'가'.repeat(201)}'`])
    await assert.rejects(db.exec(`insert into shared_trials (owner_hash, title, price, category, worry) values ('h', ${bad})`))
  assert.deepEqual(errors, [])
  console.log('Shared court OK')
} finally {
  await browser.close()
}
