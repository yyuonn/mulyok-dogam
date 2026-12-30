import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/generativelanguage|fonts\.google/.test(r.url())) errors.push('unexpected external request')
  })
  const base = 'http://127.0.0.1:3105'
  await page.goto(base)
  await page.getByText('지갑 서기의 접수처', { exact: true }).waitFor()
  await page.getByRole('button', { name: '설정', exact: true }).click()
  await page.locator('#set-reset').waitFor()
  assert.equal(await page.locator('#use-ai').count(), 0)
  await page.getByRole('button', { name: '홈', exact: true }).click()
  await page.getByText('지갑 서기의 접수처', { exact: true }).waitFor()
  assert.equal(await page.locator('h1').innerText(), '물욕도감')
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready
    return [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family))]
  })
  console.log('loaded', fonts)
  assert(fonts.some((f) => /Noto/i.test(f)))
  assert(fonts.some((f) => /Nanum/i.test(f)))
  for (const name of ['analysis', 'clerk', 'diary', 'witness']) {
    const res = await page.request.post(base + '/api/ai/' + name, {
      headers: { origin: base, 'x-mulyok-consent': 'approved', 'x-mulyok-mode': 'adult-kr' },
      data: {},
    })
    assert.equal(res.status(), 403)
  }
  assert.deepEqual(errors, [])
  console.log('production AI hidden, four 403s, home, fonts OK')
} finally {
  await browser.close()
}
