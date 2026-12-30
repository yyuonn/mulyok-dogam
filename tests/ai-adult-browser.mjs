// Age check and daily limit. Needs `npm test` first (dist) and a server with MULYOK_AI_MODE=adult-kr.
// Requests are answered here, so nothing reaches Google; the counting SQL runs on PGlite.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const { PGlite } = require('@electric-sql/pglite')
const { AI_TOTAL_PER_DAY, quotaOn } = require('../dist/lib/ai/quota.js')
const url = process.env.AI_URL || 'http://127.0.0.1:3106'
assert(['localhost', '127.0.0.1'].includes(new URL(url).hostname))

const db = new PGlite()
await db.exec(readFileSync(new URL('../db/ai.sql', import.meta.url), 'utf8'))
const quota = quotaOn(async (s, ...v) => (await db.sql(s, ...v)).rows)
const user = (n) => '77777777-7777-4777-8777-' + String(n).padStart(12, '0')
await db.exec("insert into ai_usage values (current_date - 30, 'old', 1)")
const mine = await Promise.all(Array.from({ length: 12 }, () => quota(user(0))))
assert.equal(mine.filter((x) => x === 'ok').length, 10)
let ok = 10
for (let n = 1; n <= AI_TOTAL_PER_DAY; n++) if ((await quota(user(n))) === 'ok') ok++
assert.equal(ok, AI_TOTAL_PER_DAY)
assert.equal((await db.query("select 1 from ai_usage where who = 'old'")).rows.length, 0)

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(5000)
  const keys = []
  await p.route('**/api/ai/**', (r) => {
    keys.push(r.request().headers()['x-mulyok-key'])
    return r.fulfill({ status: 429, json: { error: 'daily' } })
  })
  const on = () => p.getAttribute('#use-ai', 'aria-checked')
  const button = (t) => p.getByRole('button', { name: t, exact: true })
  await p.goto(url)
  await button('설정').click()
  await p.click('#use-ai')
  await p.getByText('만 18세 이상인가요?').waitFor()
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  assert.deepEqual(await p.evaluate(async () => (await axe.run()).violations.map((v) => v.id)), [])
  if (process.env.CAPTURE_DIR) await p.screenshot({ path: process.env.CAPTURE_DIR + '/ai-age.png' })
  await button('아니요').click()
  assert.equal(await on(), 'false')
  await p.click('#use-ai')
  assert.equal(await on(), 'false')
  await button('네, 맞아요').click()
  assert.equal(await on(), 'true')
  await p.getByText(/하루 10번까지 요청할 수 있어요/).waitFor()
  await p.reload()
  await p.locator('nav').getByText('재판소').click()
  await p.getByText('의견 2개 보기', { exact: true }).click()
  await p.fill('#comment-headphone', '착용감을 먼저 확인해 봐요')
  await button('남기기').click()
  await p.getByText(/서기.*(정리|요약)|의견.*정리/).last().click()
  await button('한 번 허용').click()
  await p.getByText(/오늘 쓸 수 있는 AI 횟수를 모두 썼어요/).waitFor()
  assert.match(keys[0], /^[0-9a-f-]{36}$/)
  console.log('AI age check and daily limit OK')
} finally {
  await browser.close()
}
