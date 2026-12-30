// Captures every screen of the design overview in all five worlds.
//   CAPTURE_DIR=dir   save each screen as <world>-<key>.webp
//   DESIGN_HTML=file  write the overview page, using docs/mulyok-dogam-full-design.html as the shell
//   ONLY=a,b          limit to these overview keys
//   AUDIT=1           run axe-core and overflow checks on every screen
// Needs the mock server: MULYOK_AI_MODE=mock npm run dev
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const url = process.env.P8_URL || 'http://localhost:3000'
assert(['localhost', '127.0.0.1'].includes(new URL(url).hostname))
const { CAPTURE_DIR, DESIGN_HTML, AUDIT } = process.env
const width = Number(process.env.VIEWPORT_WIDTH || 360)
const KEY = 'mulyok-dogam:v1'
const shell = readFileSync('docs/mulyok-dogam-full-design.html', 'utf8')
const keys = [...shell.matchAll(/data-k="([^"]+)"/g)].map((m) => m[1])
const worlds = ['court', 'lab', 'village', 'museum', 'inner']
if (CAPTURE_DIR) mkdirSync(CAPTURE_DIR, { recursive: true })

const diary = (id, extra) => ({
  id, trialId: null, title: id, price: 12000, category: '취미', date: '2026-12-20', decision: 'bought',
  worry: '', rating: null, feeling: '', review: '', retros: [], draft: false, createdAt: 1, ...extra,
})
const four = [
  diary('d-paint', { title: '그림 도구', price: 18000, rating: 4, feeling: '두근두근', sticker: 'smile', stickerFace: 'rabbit', createdAt: 4 }),
  diary('d-cake', { title: '기간 한정 케이크', price: 8500, category: '식비', rating: 2, feeling: '두근두근', sticker: 'cry', stickerFace: 'woman', createdAt: 3 }),
  diary('d-bag', {
    trialId: 'bag', title: '통학 가방', price: 68000, category: '패션', decision: 'skipped', feeling: '아직 고민돼요',
    worry: '노트북이랑 텀블러를 같이 넣으면 지금 가방 지퍼가 안 잠겨. 새로 살까?',
    review: '텀블러를 넣으면 지퍼가 끝까지 잠기지 않았다.', sticker: 'think', stickerFace: 'cat', createdAt: 2,
  }),
  diary('d-ticket', { title: '전시 티켓', rating: 5, feeling: '두근두근', review: '좋아하는 그림을 한참 봤다.', sticker: 'love', stickerFace: 'dog', createdAt: 1 }),
]
const criterion = { id: 'k1', text: '텀블러를 넣고 지퍼를 끝까지 잠가 보기', category: '패션', sourceDiaryId: 'd-bag', createdAt: Date.UTC(2026, 11, 20) }
const decided = (d) => { d.trials.find((t) => t.id === 'bag').decision = 'skipped' }
const states = {
  empty: () => {},
  rich: (d) => { d.diaries = four; d.criteria = [criterion]; decided(d) },
  retro: (d) => {
    states.rich(d)
    d.diaries = four.map((x) => x.id === 'd-bag' ? { ...x, retros: [{ id: 'r1', date: '2026-12-20', text: '한 주 지나니 지금 가방도 쓸 만하다.' }] } : x)
  },
  draft: (d) => { decided(d); d.diaries = [{ ...four[2], draft: true, feeling: '', review: '', sticker: undefined }] },
  mine: (d) => {
    states.rich(d)
    d.trials.unshift({
      id: 'new-bag', caseNo: '2026-0421', title: '새 통학 가방', price: 79000, category: '패션',
      worry: '텀블러와 노트북을 같이 넣어도 지퍼가 잠길까?', art: 'bag', lines: [], owner: 'me', isExample: false,
      baseBuy: 0, baseWait: 0, myVote: null, comments: [], decision: null, visibility: 'friends', createdAt: '2026-12-20',
    })
  },
  commented: (d) => {
    const t = d.trials.find((x) => x.id === 'headphone')
    t.myVote = 'wait'
    t.comments.push({ id: 'c-me', author: '나', mine: true, text: '매장에서 착용감을 먼저 확인해 봐요.', createdAt: Date.UTC(2026, 11, 20) })
  },
  dressed: (d) => { states.rich(d); d.outfit = { hat: 'crown', eyes: 'heart', top: 'robe' } },
  months: (d) => {
    d.diaries = [4, 5, 6].flatMap((n, i) => Array.from({ length: n }, (_, j) => diary(`m-${i}-${j}`, {
      title: ['전시 티켓', '그림 도구', '스티커 묶음'][j % 3], price: j === 1 ? 6000 : 15000 + j * 3000, date: `2026-${10 + i}-0${j + 1}`,
      decision: j ? 'bought' : 'skipped', rating: j && j !== 2 ? 4 : null, feeling: j === 1 ? '두근두근' : '', createdAt: i * 10 + j,
    })))
  },
}

const tab = (name) => (u) => u.nav(name)
const all = (...steps) => async (u) => { for (const s of steps) await s(u) }
const tap = (...names) => async (u) => { for (const n of names) await u.click(n) }
const fillTrial = async (u) => {
  await u.fill('nt-title', '새 통학 가방')
  await u.fill('nt-price', '79000')
  await u.click('패션')
  await u.fill('nt-worry', '텀블러와 노트북을 같이 넣어도 지퍼가 잠길까?')
}
const bought = async (u) => {
  await all(tab('다이어리'), tap('+ 새 일기'))(u)
  await u.fill('diary-title', '전시 티켓')
  await u.fill('diary-price', '12000')
  await tap('취미', '샀어요', '5점')(u)
  await u.fill('diary-emotion', '두근두근')
  await u.fill('diary-review', '좋아하는 그림을 한참 봤다.')
}
const ask = (label) => tap(label, '한 번 허용')
const newTrial = all(tab('재판소'), tap('+ 내 고민 올리기'))
const headphone = all(tab('재판소'), (u) => u.page.getByText(/^의견 \d개 보기$/).click())
const bag = all(tab('재판소'), tap('내 재판', '통학 가방'))
const myTrial = all(tab('재판소'), tap('내 재판', '새 통학 가방'))
const records = all(tab('도감'), tap('소비 기록'))
const space = all(tab('도감'), tap('내 공간'))
const openDiary = (title) => all(tab('다이어리'), tap(title))
const dress = all(tab('홈'), tap('서기 꾸미기'))

const screens = {
  world: ['first', all(tab('홈'), tap('내 세계 고르기'))],
  home: ['empty', tab('홈')],
  worldhome: ['dressed', async (u) => {
    await tab('홈')(u)
    await tap('내 세계 고르기')(u)
    await u.page.getByText(/로 입장$/).click()
    await u.page.locator('[data-scene]').waitFor()
  }],
  dress: ['rich', dress],
  dresshat: ['rich', all(dress, tap('모자', '꽃핀'))],
  dresseyes: ['rich', all(dress, tap('안경'))],
  dresstop: ['rich', all(dress, tap('옷'))],
  court: ['empty', tab('재판소')],
  voted: ['empty', all(tab('재판소'), tap('조금 더 고민해 봐'))],
  trial: ['empty', headphone],
  consent: ['commented', all(headphone, tap('의견 정리 요청'))],
  clerk: ['commented', all(headphone, ask('의견 정리 요청'), (u) => u.see('종합 의견서'))],
  mine: ['empty', all(tab('재판소'), tap('내 재판'))],
  joined: ['commented', all(tab('재판소'), tap('참여한 재판'))],
  bag: ['empty', all(bag, tap('예시 결과 보기'))],
  decide: ['empty', all(bag, tap('예시 결과 보기', '지금 결정하기'))],
  stamp: ['empty', all(bag, tap('지금 결정하기', '안 샀어요'), (u) => u.see('일기 이어 쓰기'))],
  courtdraft: ['draft', tab('재판소')],
  new: ['empty', newTrial],
  newerror: ['empty', all(newTrial, tap('재판 올리기'))],
  newfilled: ['empty', all(newTrial, fillTrial)],
  memo: ['rich', all(newTrial, tap('패션'))],
  preview: ['empty', all(newTrial, fillTrial, tap('친구 화면 열기'))],
  mytrial: ['empty', all(newTrial, fillTrial, tap('재판 올리기'), (u) => u.see('지금 결정하기'))],
  witness: ['mine', all(myTrial, ask('증인 요청'), (u) => u.see('AI 질문'))],
  deltrial: ['mine', all(myTrial, tap('재판 삭제'))],
  listempty: ['empty', tab('다이어리')],
  listdraft: ['draft', tab('다이어리')],
  list: ['rich', tab('다이어리')],
  listfilter: ['rich', all(tab('다이어리'), tap('안 샀어요'))],
  diarynew: ['empty', all(tab('다이어리'), tap('+ 새 일기'))],
  diaryerror: ['empty', all(tab('다이어리'), tap('+ 새 일기', '일기 저장하기'))],
  diarybuy: ['empty', all(bought, tap('강아지'), (u) => u.page.getByRole('button', { name: '설렘 스티커' }).click())],
  diaryskip: ['draft', all(tab('다이어리'), tap('통학 가방', '후련해요'))],
  writer: ['empty', all(bought, ask('일기 초안 요청'), (u) => u.see('초안 미리보기'))],
  aifail: ['empty', all((u) => { u.fail = true }, bought, ask('일기 초안 요청'), (u) => u.page.getByText(/지금은 AI를 사용할 수 없어요/).waitFor())],
  detail: ['rich', openDiary('전시 티켓')],
  retro: ['retro', openDiary('통학 가방')],
  criterion: ['rich', all(openDiary('전시 티켓'), tap('내 기준으로 남기기'))],
  criteriondone: ['rich', all(openDiary('통학 가방'), tap('내 기준으로 남기기'), (u) => u.fill('criterion-text', criterion.text), tap('기준 저장하기'))],
  deldiary: ['rich', all(openDiary('전시 티켓'), tap('일기 삭제'))],
  dexempty: ['empty', space],
  dex: ['rich', space],
  museumempty: ['empty', all(tab('다이어리'), tap('사지 않은 것들의 박물관'))],
  museum: ['rich', all(tab('다이어리'), tap('사지 않은 것들의 박물관'))],
  recordsempty: ['empty', records],
  records: ['rich', records],
  category: ['rich', all(records, (u) => u.page.locator('tbody').getByText('취미', { exact: true }).click())],
  monthready: ['months', records],
  monthreport: ['months', all(records, ask('소비 성향 분석 요청'), (u) => u.page.getByRole('article').waitFor())],
  tour: ['empty', all(space, tap('예시 전시 둘러보기'))],
  settings: ['empty', (u) => u.button('설정').click()],
  reset: ['empty', all((u) => u.button('설정').click(), (u) => u.button('체험 기록 초기화').click())],
  storage: ['empty', all(bought, (u) => u.page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full') } }), tap('일기 저장하기'))],
}
assert.deepEqual(keys.filter((k) => !screens[k]), [], 'overview keys without a capture step')

const browser = await chromium.launch({ channel: 'chrome' })
const problems = []
async function captureWorld(world) {
  const context = await browser.newContext({ viewport: { width, height: 780 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => problems.push([world, 'pageerror', e.message]))
  const encoder = await context.newPage()
  await page.bringToFront()
  let u
  await page.route('**/api/ai/**', (r) => (u.fail ? r.fulfill({ status: 429, json: { error: 'unavailable' } }) : r.continue()))
  await page.clock.setFixedTime(new Date('2026-12-20T03:00:00Z'))
  await page.goto(url)
  await page.getByText('내 세계 고르기', { exact: true }).click()
  await page.getByText(/로 입장$/).click()
  await page.locator('nav').getByText('재판소').click()
  const initial = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)
  const shots = {}
  for (const key of keys) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(key)) continue
    const [state, go] = screens[key]
    u = {
      page,
      fail: false,
      click: (t) => page.getByText(t, { exact: true }).first().click(),
      see: (t) => page.getByText(t, { exact: true }).first().waitFor(),
      nav: (t) => page.locator('nav').getByText(t, { exact: true }).click(),
      button: (t) => page.getByRole('button', { name: t, exact: true }),
      fill: (id, v) => page.fill('#' + id, v),
    }
    await page.setViewportSize({ width, height: 780 })
    let stored = null
    if (state !== 'first') {
      stored = structuredClone(initial)
      Object.assign(stored, { world, visited: true, settings: { aiEnabled: true, permissions: {} } })
      states[state](stored)
    }
    await page.evaluate(([k, v]) => (v ? localStorage.setItem(k, v) : localStorage.removeItem(k)), [KEY, stored && JSON.stringify(stored)])
    await page.reload()
    try {
      await go(u)
      await page.evaluate(async () => {
        document.activeElement?.blur()
        const s = document.createElement('style')
        s.textContent = 'nextjs-portal{display:none!important}'
        document.head.append(s)
        await document.fonts.ready
        await Promise.all(Array.from(document.images, (i) => i.decode().catch(() => {})))
      })
      if (AUDIT) await audit(page, world, key)
      // Grow the window instead of scrolling so the fixed tab bar stays at the end of the page.
      const open = await page.locator('dialog[open]').count()
      let height = 780
      // Taller windows use larger art, so measure again until the page stops growing.
      for (let i = 0; !open && i < 4; i++) {
        const next = await page.evaluate(() => Math.max(780, document.documentElement.scrollHeight))
        if (next === height) break
        height = next
        await page.setViewportSize({ width, height })
      }
      await page.setViewportSize({ width, height })
      await page.evaluate(() => scrollTo(0, 0))
      await page.mouse.move(0, 0)
      const png = (await page.screenshot()).toString('base64')
      const data = await encoder.evaluate(async (src) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + src
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        canvas.getContext('2d').drawImage(image, 0, 0)
        return canvas.toDataURL('image/webp', 0.86).split(',')[1]
      }, png)
      shots[key] = data
      if (CAPTURE_DIR) writeFileSync(`${CAPTURE_DIR}/${world}-${key}.webp`, Buffer.from(data, 'base64'))
    } catch (e) {
      problems.push([world, key, e.message.split('\n').slice(0, 3).join(' ')])
    }
  }
  await context.close()
  return shots
}

async function audit(page, world, key) {
  await page.setViewportSize({ width, height: 740 })
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  const found = await page.evaluate(async () => {
    const run = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] } })
    const issues = run.violations.map((v) => `${v.id} ${v.nodes[0].target}`)
    if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflow')
    const dialog = document.querySelector('dialog[open]')
    if (dialog && dialog.scrollWidth > dialog.clientWidth) issues.push('dialog overflow')
    return issues
  })
  if (found.length) problems.push([world, key, ...found])
}

try {
  const D = await Promise.all(worlds.map(captureWorld))
  if (problems.length) {
    console.error(problems)
    process.exitCode = 1
  } else if (DESIGN_HTML && !process.env.ONLY) {
    const start = shell.indexOf('const D=') + 8
    writeFileSync(DESIGN_HTML, shell.slice(0, start) + JSON.stringify(D) + shell.slice(shell.indexOf(',W=[', start)))
  }
  console.log(`${D.reduce((n, d) => n + Object.keys(d).length, 0)} screens, ${problems.length} problems`)
} finally {
  await browser.close()
}
