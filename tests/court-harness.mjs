// Shared by the court browser checks: people using the shared court through the real server code and SQL, on an in-memory Postgres (PGlite).
// Needs `npm test` first (dist) and a server started with any DATABASE_URL; its own database is never called.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const { PGlite } = require('@electric-sql/pglite')
const { courtStore } = require('../dist/lib/court/database.js')
const api = require('../dist/lib/court/server.js')
export const url = process.env.COURT_URL || 'http://127.0.0.1:3105'
assert(['localhost', '127.0.0.1'].includes(new URL(url).hostname))

export const db = new PGlite()
const ddl = readFileSync(new URL('../db/court.sql', import.meta.url), 'utf8')
await db.exec(ddl)
await db.exec(ddl)
export const store = courtStore(async (strings, ...values) => (await db.sql(strings, ...values)).rows)
export const rows = async () => (await db.query('select * from shared_trials order by created_at')).rows
export const send = (method, path, body, key, query = '', cookie = undefined) => {
  const req = new Request(url + '/api/court' + query, {
    method,
    headers: { host: new URL(url).host, origin: url, 'content-type': 'application/json', ...(key && { 'x-mulyok-key': key }), ...(cookie && { cookie }) },
    body: body === undefined ? undefined : body,
  })
  const [id, part, item] = (path ?? '').split('/')
  if (part === 'comments')
    return method === 'GET' ? api.listComments(store, req, id)
      : method === 'POST' ? api.addComment(store, req, id) : api.removeComment(store, req, id, item)
  if (part === 'report') return api.reportShared(store, req, id)
  if (method === 'PUT') return api.voteShared(store, req, id)
  return method === 'GET' ? (id ? api.readShared(store, req, id) : api.listShared(store, req))
    : method === 'POST' ? api.publishShared(store, req)
      : method === 'PATCH' ? api.decideShared(store, req, id) : api.removeShared(store, req, id)
}

export const browser = await chromium.launch({ channel: 'chrome' })
export const errors = []
export async function person(width, world) {
  const context = await browser.newContext({ viewport: { width, height: 740 }, reducedMotion: 'reduce' })
  const p = await context.newPage()
  p.setDefaultTimeout(5000)
  p.on('pageerror', (e) => errors.push(e.message))
  const state = { down: false, posts: 0 }
  await p.route('**/api/court**', async (route) => {
    const r = route.request()
    if (r.method() === 'POST') state.posts++
    if (state.down) return route.abort()
    const id = new URL(r.url()).pathname.split('/').slice(3).join('/')
    const res = await send(r.method(), id, r.postData() ?? undefined, r.headers()['x-mulyok-key'], new URL(r.url()).search, (await r.allHeaders()).cookie)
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
      if (['list', 'closed', 'voted', 'joined'].includes(label)) await p.locator('#shared-h').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 70))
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
  await p.getByText('내 세계 고르기', { exact: true }).click()
  await p.getByText(/로 입장$/).click()
  if (world) {
    await p.evaluate((w) => { const k = 'mulyok-dogam:v1', d = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({ ...d, world: w })) }, world)
    await p.reload()
  }
  return me
}
