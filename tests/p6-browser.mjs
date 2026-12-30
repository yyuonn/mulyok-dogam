import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright-core')
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({
  viewport: { width: Number(process.env.VIEWPORT_WIDTH || 360), height: 740 },
})
p.setDefaultTimeout(4000)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('mulyok-dogam:v1')))
const text = (t) => p.getByText(t, { exact: true })
const click = (t) => text(t).click()
const see = (t) => text(t).waitFor()
const button = (t) => p.getByRole('button', { name: t, exact: true })
const back = () => button('뒤로').click()
const fill = (id, v) => p.fill('#' + id, v)
const main = p.locator('main')
const settings = () => button('설정').click()
const requests = []
p.on('request', (req) => {
  if (req.url().includes('/api/ai/')) requests.push(req)
  if (req.url().includes('generativelanguage.googleapis.com')) errors.push('direct request')
})
const count = (n) => assert.equal(requests.length, n)
const ask = '일기 초안 요청'
async function writer() {
  await click('다이어리')
  await click('+ 새 일기')
  await fill('diary-title', '도예 수업')
  await fill('diary-price', '42000')
  await click('취미')
  await click('샀어요')
  await click('4점')
}
async function fits() {
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
}
const dialog = p.getByRole('dialog')
const article = p.getByRole('article').filter({ has: text('내 기준으로 남기기') })
const first = (name) => article.first().getByRole('button', { name, exact: true }).click()
async function allow(name) {
  await click(name)
  await click('한 번 허용')
}
async function shot(name, locator) {
  await fits()
  if (!process.env.CAPTURE_DIR) return
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await p.waitForTimeout(230)
  await p.screenshot({ path: process.env.CAPTURE_DIR + '/p6-' + name + '.png' })
}
async function post(privateTrial = false) {
  await click('재판소')
  await click('+ 내 고민 올리기')
  await fill('nt-title', privateTrial ? '혼자 고르는 가방' : '새 등교 가방')
  await fill('nt-price', '68000')
  await click('패션')
  await fill('nt-worry', '책과 물병을 함께 넣을 수 있을까?')
  if (privateTrial) await click('비공개')
  await click(privateTrial ? '혼자 판결하기' : '재판 올리기')
}
async function publish() {
  await first('증거 제출하기')
  await dialog.getByText('제출 확정').click()
  await see('증거 철회')
}
async function preview(shared) {
  await click('친구 화면 열기')
  await dialog.waitFor()
  const copy = await dialog.innerText()
  assert.equal(copy.includes('지난 가방'), shared)
  assert.equal(copy.includes('지퍼가 끝까지 잠기지 않았다'), shared)
  assert.doesNotMatch(copy, /비밀|출처|원본|관련 이유|AI 질문|지난번에|점검하기|local-|1,999원|회고/)
  assert.equal(await dialog.getByRole('button').count(), 1)
  if (shared) await shot('preview', dialog)
  await dialog.getByText('닫기').click()
}
try {
  await p.goto('http://localhost:3000')
  await click('내 세계 고르기')
  await click('욕망 박물관으로 입장')
  await p.locator('nav').getByText('재판소').click()
  await settings()
  await p.click('#use-ai')
  await p.getByText(/모의 검수/).waitFor()
  await back()
  await click('의견 2개 보기')
  await fill('comment-headphone', '착용감을 먼저 확인해 봐요')
  await click('남기기')
  await allow('의견 정리 요청')
  await see('종합 의견서')
  await shot('clerk', text('종합 의견서'))
  await button('조금 더 고민해 봐').click()
  await see('종합 의견서')
  await fill('comment-headphone', '잠시 기다려도 좋아요')
  await click('남기기')
  await see('새 의견 반영하기')
  count(1)
  await p.route(
    '**/api/ai/clerk',
    (r) => r.fulfill({ json: { buy: [], wait: ['한 주 기다리기'], issue: '사용 빈도' } }),
    { times: 1 },
  )
  await allow('새 의견 반영하기')
  await see('찬성 근거 · 해당 의견 없음')
  await see('쟁점 · 사용 빈도')
  assert.equal(requests[1].postDataJSON().comments.length, 4)
  await fill('comment-headphone', '무게도 봐요')
  await click('남기기')
  await p.route('**/api/ai/clerk', (r) => r.fulfill({ json: {} }), { times: 1 })
  await allow('새 의견 반영하기')
  await p.getByText(/응답 형식을 확인할 수 없어요/).waitFor()
  await see('무게도 봐요')
  assert.equal((await data()).trials[0].myVote, 'wait')
  count(3)
  console.log('clerk refresh, tally, missing side and manual fallback passed')
  await back()
  await click('내 재판')
  await click('통학 가방')
  await see('과거 소비 내역이 없어요.')
  await click('지금 결정하기')
  await click('안 샀어요')
  await dialog.getByText('일기 이어 쓰기').click()
  await click('후련해요')
  await fill('diary-body', '나만 읽을 비밀 본문')
  await fill('diary-thought', '지퍼가 열렸다')
  await click('유머')
  count(3)
  await allow(ask)
  await see('초안 미리보기')
  const sent = requests[3].postDataJSON()
  assert.equal(sent.decision, 'skipped')
  assert.doesNotMatch(requests[3].postData(), /비밀|comments|income|price|trialId|body/)
  assert.equal((await data()).diaries[0].draft, true)
  await click('본문에 적용하기')
  await dialog.getByText('취소').click()
  assert.equal(await p.inputValue('#diary-body'), '나만 읽을 비밀 본문')
  await click('본문에 적용하기')
  await dialog.getByText('본문 교체').click()
  const generated = await p.inputValue('#diary-body')
  assert.match(generated, /사지 않기로 했다/)
  assert(generated.length >= 150 && generated.length <= 300)
  await fill('diary-body', '내가 직접 고친 문장')
  await click('감성')
  await click('유머')
  await click('저장한 결과 보기')
  count(4)
  await p.route(
    '**/api/ai/diary',
    (r) => r.fulfill({ json: { decision: 'bought', draft: '다른 선택'.repeat(40) } }),
    { times: 1 },
  )
  await allow('초안 다시 생성하기')
  await p.getByText(/응답 형식을 확인할 수 없어요/).waitFor()
  await p.getByText(/남은 생성 2회/).waitFor()
  await allow('초안 다시 생성하기')
  await p.getByText(/남은 생성 1회/).waitFor()
  await click('감성')
  count(6)
  await allow(ask)
  await p.getByText(/생성 횟수를 모두/).waitFor()
  assert.equal(await text('초안 다시 생성하기').count(), 0)
  assert.equal(await p.inputValue('#diary-body'), '내가 직접 고친 문장')
  await shot('writer', text('초안 미리보기'))
  await click('일기 저장하기')
  await see('내가 직접 고친 문장')
  await click('일기 고쳐 쓰기')
  await p.getByText(/생성 횟수를 모두/).waitFor()
  await click('유머')
  await click('저장한 결과 보기')
  await see('초안 미리보기')
  count(7)
  await back()
  await writer()
  await allow(ask)
  await click('본문에 적용하기')
  assert.match(await p.inputValue('#diary-body'), /구매하기로 했다/)
  await fill('diary-body', '도예 기록')
  await click('일기 저장하기')
  await see('도예 기록')
  count(8)
  console.log('trial and direct writer, cancellation, editing, style cache, failure and limits passed')
  await p.evaluate(() => {
    const key = 'mulyok-dogam:v1'
    const d = JSON.parse(localStorage.getItem(key))
    const now = new Date()
    d.diaries = Array.from({ length: 5 }, (_, i) => {
      const date = new Date(Date.UTC(now.getFullYear(), now.getMonth() - i, 1)).toISOString().slice(0, 10)
      return {
        ...d.diaries[0],
        id: 'local-' + i,
        title: i ? '예전 소품 ' + i : '지난 가방',
        date,
        category: '패션',
        price: 1999,
        feeling: '후련해요',
        rating: i % 2 ? 4 : null,
        decision: i % 2 ? 'bought' : 'skipped',
        body: '비밀 본문',
        worry: '비밀 고민',
        review: i === 4 ? '기간 밖 기록' : i ? '예전 소품 후기 ' + i : '비밀 후기',
        retros: i ? [] : [{ id: 'note', date, text: '지퍼가 끝까지 잠기지 않았다' }],
      }
    })
    localStorage.setItem(key, JSON.stringify(d))
  })
  await p.reload()
  await post()
  await see('관련 기록이 4건 있어요. 증인은 나만 볼 수 있어요.')
  await preview(false)
  count(8)
  await p.route(
    '**/api/ai/witness',
    (r) => r.fulfill({ json: { matches: [{ number: 5, reason: '근거' }], question: '질문' } }),
    { times: 1 },
  )
  await allow('증인 요청')
  await p.getByText(/응답 형식을 확인할 수 없어요/).waitFor()
  await see('기본 질문 · 다음에 꼭 확인하고 싶은 점은 뭐야?')
  assert.equal(await article.count(), 0)
  await allow('증인 요청')
  await see('AI 질문')
  assert.equal(await article.count(), 3)
  assert.equal(requests[9].postDataJSON().candidates.length, 4)
  assert.doesNotMatch(requests[9].postData(), /기간 밖|비밀|local-|1999|지난 가방/)
  assert.match(await article.first().innerText(), /지퍼가 끝까지 잠기지 않았다/)
  await shot('witness', article.first())
  await first('원본 일기 보기')
  await see('비밀 본문')
  await back()
  await click('저장한 결과 보기')
  await first('내 기준으로 남기기')
  assert.match(await p.inputValue('#criterion-text'), /지난번에/)
  await fill('criterion-text', '지퍼가 닫히는지 점검하기')
  await click('기준 저장하기')
  await click('재판으로 돌아가기')
  assert.equal((await data()).criteria[0].sourceDiaryId, 'local-0')
  await click('저장한 결과 보기')
  await first('증거 제출하기')
  await dialog.getByText('취소').click()
  await preview(false)
  await publish()
  await preview(true)
  await click('증거 철회')
  await preview(false)
  await publish()
  await click('재판 수정')
  assert.match(await p.getByTestId('friend-preview').innerText(), /지퍼가 끝까지/)
  await back()
  await click('저장한 결과 보기')
  await first('원본 일기 보기')
  await click('일기 고쳐 쓰기')
  await fill('diary-body', '수정한 본문')
  await click('일기 저장하기')
  await see('일기 고쳐 쓰기')
  await see('수정한 본문')
  await back()
  await see('증인 요청')
  await preview(false)
  count(10)
  await post(true)
  await allow('증인 요청')
  await see('AI 질문')
  assert.equal(await article.count(), 3)
  assert.doesNotMatch(await main.innerText(), /친구 화면 열기|증거 제출하기/)
  await button('홈').click()
  await see('지갑 서기의 접수처')
  count(11)
  assert(requests.every((r) => r.headers()['x-mulyok-mode'] === 'mock'))
  assert.deepEqual(errors, [])
  console.log(
    'witness boundaries, invalid numbers, local originals, criterion, submission, withdrawal, source change, private trial and home passed',
  )
} catch (error) {
  console.log((await main.innerText()).slice(-540), errors)
  throw error
} finally {
  await browser.close()
}
