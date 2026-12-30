import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const mode = process.env.P8_MODE || 'mock'
const base = process.env.P8_URL || 'http://localhost:3000'
const width = Number(process.env.VIEWPORT_WIDTH || 360)
const ai = mode !== 'off'
const simulateLimit = process.env.P8_SIMULATE_429 === '1'
if (simulateLimit) assert.equal(mode, 'mock')
assert(['mock', 'off', 'adult-kr'].includes(mode))
if (ai) assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname))
const browser = await chromium.launch({ channel: 'chrome' })
const calls = []
const errors = []
const failures = []

async function opening() {
  const page = await browser.newPage({ viewport: { width, height: 740 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(7000)
  page.on('pageerror', e => errors.push(e.name))
  await page.route('**/api/ai/**', route => {
    const req = route.request()
    const feature = new URL(req.url()).pathname.split('/').at(-1)
    if (!ai || calls.includes(feature) || req.headers()['x-mulyok-mode'] !== mode ||
        req.headers()['x-mulyok-consent'] !== 'approved' ||
        new URL(req.url()).origin !== new URL(base).origin) {
      errors.push('unexpected request')
      return route.abort()
    }
    calls.push(feature)
    if (simulateLimit) return route.fulfill({ status: 429, json: { error: 'unavailable' } })
    return route.continue()
  })
  await page.route('**/api/court**', route => route.fulfill({ json: { entries: [] } }))
  await page.route('https://generativelanguage.googleapis.com/**', route => {
    errors.push('direct request')
    return route.abort()
  })
  await page.clock.setFixedTime(new Date('2026-12-20T03:00:00Z'))
  await page.goto(base)
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  const text = name => page.getByText(name, { exact: true })
  const click = name => text(name).click()
  const button = name => page.getByRole('button', { name, exact: true })
  const back = () => button('뒤로').click()
  const data = () => page.evaluate(() => JSON.parse(localStorage.getItem('mulyok-dogam:v1')))
  async function audit(label) {
    const problems = await page.evaluate(async () => {
      await document.fonts.ready
      const result = await axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice'] },
      })
      const issues = result.violations.map(v => [v.id, v.nodes[0].target])
      if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflow')
      const dialog = document.querySelector('dialog[open]')
      if (dialog && dialog.scrollWidth > dialog.clientWidth) issues.push('dialog overflow')
      if (document.querySelector('pre:not([aria-hidden=true])')) issues.push('decoration')
      if (document.getAnimations().some(a => a.playState === 'running')) issues.push('motion')
      const tabs = [...document.querySelectorAll('nav button')].map(el => el.getBoundingClientRect())
      if (tabs.some((r,i) => r.height < 44 || r.left < (tabs[i-1]?.right ?? 0) || r.right > innerWidth))
        issues.push('navigation')
      return issues
    })
    if (problems.length) errors.push([label, problems])
    if (process.env.CAPTURE_DIR && !ai && ['court', 'stamp', 'preview', 'long decision'].includes(label)) {
      await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + width + '-' + label + '.png' })
    }
  }
  async function ask(feature, label) {
    await click(label)
    await text((mode === 'mock' ? '테스트 서버' : 'Google Gemini') + '에 보낼 내용').waitFor()
    const response = page.waitForResponse(r => r.url() === base + '/api/ai/' + feature, { timeout: 23000 })
    await click('한 번 허용')
    const status = (await response).status()
    console.log(feature, status)
    if (status !== 200) {
      failures.push([feature, status])
      await page.getByText(/지금은 AI를 사용할 수 없어요/).waitFor()
      return false
    }
    return true
  }
  await page.getByText(/기록은 이 브라우저에만/).waitFor()
  assert.equal(await data(), null)
  await audit('start')
  // A new visitor starts at home and never has to choose a world.
  await text('지갑 서기의 접수처').waitFor()
  await page.locator('nav').getByText('재판소').click()
  await button('사도 좋겠어').waitFor()
  assert.equal(await data(), null)
  await button('설정').click()
  await audit('settings')
  if (ai) {
    await page.getByText(mode === 'mock' ? /모의 검수/ : /국내 만 18세 이상 전용/).waitFor()
    await page.click('#use-ai')
  } else assert.equal(await page.locator('#use-ai').count(), 0)
  await back()
  return { page, text, click, button, back, data, audit, ask }
}

async function demo() {
  const { page, text, click, button, back, data, audit, ask } = await opening()
  const dialog = page.getByRole('dialog')
  const group = name => page.getByRole('group', { name, exact: true })
  const equal = async (a, b) => {
    const l = await button(a).boundingBox()
    const r = await button(b).boundingBox()
    assert(l.height >= 44 && l.height === r.height && Math.abs(l.width - r.width) < 1)
  }
  await audit('court')
  await equal('사도 좋겠어', '조금 더 고민해 봐')
  const newTrial = await button('+ 내 고민 올리기').boundingBox()
  assert(newTrial.y + newTrial.height <= (await page.locator('nav').boundingBox()).y)
  await button('조금 더 고민해 봐').click()
  await group('사도 좋겠어 3표, 조금 더 고민해 봐 3표').waitFor()
  assert.equal(await button('조금 더 고민해 봐').getAttribute('aria-pressed'), 'true')
  await click('의견 2개 보기')
  await page.fill('#comment-headphone', '매장에서 착용감을 먼저 확인해 봐요.')
  await click('남기기')
  assert.equal((await data()).trials[0].comments.length, 3)
  assert.equal(calls.length, 0)
  if (ai && await ask('clerk','의견 정리 요청')) await text('종합 의견서').waitFor()
  await audit('clerk')
  await back()
  await click('내 재판')
  await click('통학 가방')
  await click('예시 결과 보기')
  await group('사도 좋겠어 2표, 조금 더 고민해 봐 5표').waitFor()
  await click('지금 결정하기')
  await equal('샀어요','안 샀어요')
  await audit('decision')
  for (const key of ['Shift+Tab', 'Tab', 'Tab', 'Tab', 'Tab']) {
    await page.keyboard.press(key)
    assert(await dialog.evaluate(el => el.contains(document.activeElement)))
  }
  await page.keyboard.press('Escape')
  assert(await button('지금 결정하기').evaluate(el => el === document.activeElement))
  await click('지금 결정하기')
  await click('안 샀어요')
  await dialog.getByRole('heading', { name: /보류 결정/ }).waitFor()
  await audit('stamp')
  await dialog.getByText('일기 이어 쓰기').click()
  await click('후련해요')
  const note = '텀블러를 넣으면 지퍼가 끝까지 잠기지 않았다.'
  await page.fill('#diary-thought', note)
  if (ai && await ask('diary','일기 초안 요청')) {
    await click('본문에 적용하기')
    const length = (await page.inputValue('#diary-body')).length
    assert(length >= 150 && length <= 300)
  } else await page.fill('#diary-body', '수납 공간을 확인하고 다시 생각하기로 했다.')
  assert.equal((await data()).diaries[0].draft, true)
  await audit('diary')
  await click('일기 저장하기')
  await text('일기 고쳐 쓰기').waitFor()
  const bag = (await data()).diaries[0]
  await click('다이어리')
  await click('사지 않은 것들의 박물관')
  await text('실제로 저축한 돈과 달라요').waitFor()
  await page.getByRole('region').getByText('68,000원', { exact: true }).waitFor()
  assert.equal(await page.locator('main li').count(), 1)
  assert.equal(bag.decision, 'skipped')
  assert.equal((await data()).diaries.length, 1)
  await audit('museum')
  await click('다이어리')
  await click('+ 새 일기')
  await page.fill('#diary-title', '전시 티켓')
  await page.fill('#diary-price', '12000')
  await click('취미')
  await click('샀어요')
  await click('5점')
  await click('일기 저장하기')
  await text('일기 고쳐 쓰기').waitFor()
  await click('도감')
  await text('전시 중 2점').waitFor()
  await audit('shelf')
  await click('소비 기록')
  assert.match(await page.locator('tbody tr').filter({has: text('취미')}).innerText(), /12,000원.*5.0점/)
  assert.match(await page.locator('tfoot').innerText(), /12,000원/)
  await click('재판소')
  await click('+ 내 고민 올리기')
  await page.fill('#nt-title','새 통학 가방')
  await page.fill('#nt-price','79000')
  await click('패션')
  await page.fill('#nt-worry','텀블러와 노트북을 같이 넣어도 지퍼가 잠길까?')
  await click('재판 올리기')
  const witness = ai && await ask('witness','증인 요청')
  if (witness) {
    await text('AI 질문').waitFor()
    await click('원본 일기 보기')
  } else {
    await text('기본 질문 · 다음에 꼭 확인하고 싶은 점은 뭐야?').waitFor()
    await click('같은 분야 일기 보기 · 통학 가방')
  }
  await text(note).waitFor()
  if (witness) {
    await back()
    await click('저장한 결과 보기')
  }
  await click('내 기준으로 남기기')
  const rule = '텀블러를 넣고 지퍼를 끝까지 잠가 보기'
  await page.fill('#criterion-text', rule)
  await click('기준 저장하기')
  assert.equal((await data()).criteria[0].sourceDiaryId, bag.id)
  await click('다음 고민 올리기')
  await click('패션')
  await text(rule).waitFor()
  await page.fill('#nt-title', 'W'.repeat(40))
  await page.fill('#nt-price','9007199254740991')
  await page.fill('#nt-worry','가방 크기가 적당할까?')
  await audit('long name')
  await click('친구 화면 열기')
  assert(!(await dialog.innerText()).includes(rule))
  await audit('preview')
  await click('닫기')
  await click('재판 올리기')
  await text('9,007,199,254,740,991원').waitFor()
  await audit('trial')
  await click('지금 결정하기')
  await audit('long decision')
  await click('닫기')
  await click('도감')
  await click('소비 기록')
  await text('총 15건까지 13건 더 필요해요.').waitFor()
  assert.equal(await text('소비 성향 분석 요청').count(), 0)
  await audit('records')
  await click('홈')
  await audit('home')
  assert.deepEqual(calls, ai ? ['clerk','diary','witness'] : [])
  await page.close()
  console.log('Demo sequence OK', width, mode)
}

async function monthly() {
  const { page, click, text, button, data, audit, ask } = await opening()
  await click('홈')
  await click('내 세계 고르기')
  await click('욕망 박물관으로 입장')
  await page.evaluate(() => {
    const key = 'mulyok-dogam:v1'
    const d = JSON.parse(localStorage.getItem(key))
    d.diaries = [4, 5, 6].flatMap((n, i) => Array.from({ length: n }, (_, j) => ({
      id: 'private-' + i + '-' + j,
      trialId: null,
      title: '가상 전시 ' + i + '-' + j,
      price: 12345,
      date: '2026-' + (10 + i) + '-01',
      category: '취미',
      decision: j ? 'bought' : 'skipped',
      rating: j && j !== 2 ? 4 : null,
      feeling: '',
      worry: '',
      body: '기기 전용',
      review: '',
      retros: [],
      draft: false,
      createdAt: i * 10 + j,
    })))
    localStorage.setItem(key, JSON.stringify(d))
  })
  await page.reload()
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  await click('도감')
  await click('소비 기록')
  await button('기간 통계와 원본 일기').click()
  await text('구매 12건 · 보류 3건 (20%)').waitFor()
  await text('구매 평가 9건 · 평균 4.0점').waitFor()
  const report = page.getByRole('article', { name: '2026년 12월 분석 결과' })
  const success = ai && await ask('analysis', '소비 성향 분석 요청')
  if (success) {
    await report.getByText('취향 수집가').waitFor()
    await report.getByRole('button', { name: /근거 일기 12건/ }).click()
    assert.equal(await report.locator('li').count(), 12)
  } else {
    assert.equal(await report.count(), 0)
    await text('구매 평가 9건 · 평균 4.0점').waitFor()
  }
  const before = await data()
  for (const world of ['소비 재판소','물욕 연구소','소비 마을','내면세계','욕망 박물관']) {
    await button('설정').click()
    await page.locator('main').getByText(world, { exact: true }).click()
    await page.getByRole('button', { name: /로 입장$/ }).click()
    await text('총 15건').waitFor()
    if (success) await report.getByText('취향 수집가').waitFor()
    await audit(world + ' records')
    await click('내 공간')
    await text('전시 중 15점').waitFor()
    await text('안경 쓴 지갑 서기').waitFor()
    await audit(world + ' shelf')
    const after = await data()
    assert.deepEqual(after.diaries, before.diaries)
    assert.deepEqual(after.aiResults, before.aiResults)
    await click('소비 기록')
  }
  if (success) {
    await page.clock.setFixedTime(new Date('2027-01-01T03:00:00Z'))
    await page.reload()
    await click('도감')
    await click('소비 기록')
    await button('2026년 12월 분석').click()
    await report.getByText('취향 수집가').waitFor()
    assert.equal((await data()).aiResults.length, 1)
  }
  assert.deepEqual(calls, ai ? ['clerk','diary','witness','analysis'] : [])
  console.log('Separate profile, five worlds, monthly records OK', width, mode)
  await page.close()
}

try {
  await demo()
  await monthly()
  assert.deepEqual(errors, [])
  assert.deepEqual(failures, simulateLimit ? calls.map(name => [name, 429]) : [])
} finally {
  await browser.close()
}
