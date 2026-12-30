import { z } from 'zod'
import { supported } from './profile'

export const features = {
  clerk: '재판 서기',
  diary: '다이어리 작가',
  witness: '증인',
  analysis: '소비 성향 분석가',
} as const
export type Feature = keyof typeof features
export type Mode = 'off' | 'mock' | 'adult-kr'

// A surname, a common given name, then a word end or a particle. Everyday words of the same shape are listed first.
export const fullName = new RegExp(
  '(?:^|[^가-힣])' +
    '(?!나은지|하소연|최우수|지정석|조수석|전자동|유아동|정회원|유치원|구성원|조합원|임직원|이고민|안[좋맞남많같]아)' +
    '[김이박최정강조윤장임한오서신권황안송전고문손유홍민남백허심노하곽성차주우구진류나지엄채원천양]' +
    '(?:[가-힣][수민희훈우연준현진유빈원혁윤영아경찬호정석동]|[은민수현윤예연혜명영선희]지)' +
    '(?=\\s|$|[^가-힣]|이랑|랑|이가|이는|이도|이를|이|가|은|는|을|를|도|만|의|와|과|하고|에게|한테|께|보다|처럼|부터|까지|네|님|씨|야|아|라고)',
)

// Reject suspected personal information before any excerpt is displayed or sent.
// The same checks run again at the server boundary.
export function sensitive(value: string) {
  const text = value.normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/gu, '')
  const compact = text.replace(/[\s.,()_+\-/]/g, '')
  return (
    /www\./i.test(text) ||
    /[＠@]|https?:|(?:전화|연락처|카톡|카카오톡|이메일|학번|주민번호|계좌|카드번호|우편번호|아이디|비밀번호|주소|실명|이름|월급|연봉|용돈|잔액|소득|지출내역|가용금액|통장|생년월일|인스타|학교명)/i.test(
      compact,
    ) ||
    /\d{6,}|\d+(?:만|천|백|억)?원|[가-힣]+(?:대로|로|길)\d|[가-힣]+(?:동|호)\d+호/.test(compact) ||
    /(?:^|[^가-힣])[김이박최정강조윤장임한오서신권황안송전고문손유홍민남백허심노하곽성차주우구진류나지엄채원천양][가-힣]{2}(?=님|씨|에게|한테|입니다|이야)/.test(
      text,
    ) ||
    fullName.test(text) ||
    /(?:^|\s)[A-Z][a-z]+ [A-Z][a-z]+\b|[a-z0-9_-]{24,}/.test(text)
  )
}

const plain = (limit: number) => z.string().trim().min(1).max(limit)
const field = (limit: number) => plain(limit).refine((v) => !sensitive(v), 'private')
const choice = z.enum(['bought', 'skipped'])
const category = z.enum(['패션', '전자기기', '식비', '취미', '기타'])
const count = z.number().int().min(0).max(10000)
const rank = z.number().int().min(1).max(12)
const type = z.enum([
  '신중한 탐정',
  '취향 수집가',
  '소확행 탐험가',
  '감정 여행자',
  '지갑 수호자',
  '호기심 연구원',
  '가치 감별사',
  '균형 조율사',
  '근거 부족',
])

export const inputs = {
  clerk: z.strictObject({ worry: field(200), comments: z.array(field(120)).min(3).max(50) }),
  diary: z.strictObject({
    product: field(40),
    decision: choice,
    style: z.enum(['감성', '담백', '유머']),
    reason: field(300).optional(),
    feeling: field(40).optional(),
    result: field(300).optional(),
  }),
  witness: z
    .strictObject({
      product: field(40),
      category,
      worry: field(200).optional(),
      candidates: z
        .array(z.strictObject({ number: rank, decision: choice, excerpt: field(120) }))
        .min(1)
        .max(12),
    })
    .refine((v) => v.candidates.every((c, i) => c.number === i + 1)),
  analysis: z
    .strictObject({
      months: z.array(count.min(1)).length(3),
      categories: z
        .array(
          z.strictObject({
            category,
            purchases: count,
            monthCount: count.max(3),
            rated: count,
            average: z.number().min(1).max(5).nullable(),
          }),
        )
        .length(5),
      skipped: count,
      skipMonths: count.max(3),
      feelings: z.array(z.strictObject({ bought: count, skipped: count })).max(10000),
      considered: count,
      positiveUse: count,
      smallHappy: count,
      distributed: z.boolean(),
      uniqueItems: count,
      fields: count.min(1).max(5),
    })
    .refine((v) => {
      const total = v.months.reduce((s, n) => s + n, 0)
      const rated = v.categories.reduce((s, c) => s + c.rated, 0)
      const buyingFields = v.categories.filter((c) => c.purchases > 0).length
      return (
        total >= 15 &&
        v.considered <= total &&
        v.uniqueItems <= total &&
        v.fields >= buyingFields &&
        v.fields <= buyingFields + v.skipped &&
        v.smallHappy <= rated &&
        v.positiveUse <= rated &&
        (v.skipped === 0) === (v.skipMonths === 0) &&
        v.skipMonths <= v.skipped &&
        v.categories.every(
          (c) => c.monthCount <= c.purchases && (c.monthCount === 0) === (c.purchases === 0),
        ) &&
        v.feelings.every((g) => g.bought + g.skipped > 0) &&
        new Set(v.categories.map((c) => c.category)).size === 5 &&
        v.categories.every((c) => c.rated <= c.purchases && (c.rated === 0) === (c.average === null)) &&
        v.categories.reduce((s, c) => s + c.purchases, v.skipped) === total &&
        v.feelings.reduce((s, c) => s + c.bought, 0) <= total - v.skipped &&
        v.feelings.reduce((s, c) => s + c.skipped, 0) <= v.skipped
      )
    }),
}
const lines = z.array(field(200)).max(6)
export const outputs = {
  clerk: z.strictObject({ buy: lines, wait: lines, issue: field(250) }),
  diary: z.strictObject({ decision: choice, draft: field(300).min(150) }),
  witness: z.strictObject({
    matches: z.array(z.strictObject({ number: rank, reason: field(150) })).max(3),
    question: field(150),
  }),
  analysis: z.strictObject({
    type,
    title: field(50),
    observation: field(300),
    action: field(150),
    evidence: z.enum([
      'purchases',
      'skipped',
      'rated',
      'topPurchases',
      'considered',
      'positiveUse',
      'smallHappy',
      'repeatedChoice',
      'uniqueItems',
    ]),
    value: count,
  }),
}

export type Input<F extends Feature> = z.infer<(typeof inputs)[F]>
export type Result<F extends Feature> = z.infer<(typeof outputs)[F]>

export function validateResult<F extends Feature>(
  feature: F,
  input: Input<F>,
  raw: unknown,
): Result<F> | null {
  const parsed = outputs[feature].safeParse(raw)
  if (!parsed.success) return null
  const out = parsed.data
  if ('draft' in out) {
    if (!('decision' in input) || input.decision !== out.decision) return null
    const conflict =
      out.decision === 'skipped'
        ? /(?:결국|나는|오늘은)\s*(?:샀다|구매했다|구매하기로 했다|사기로 했다)/
        : /(?:결국|나는|오늘은)\s*(?:보류했다|사지 않았다|사지 않기로 했다|구매하지 않았다)/
    if (conflict.test(out.draft) || /(?:[1-5]\s*점|별점|★)/.test(out.draft)) return null
  }
  if (
    'matches' in out &&
    (!('candidates' in input) ||
      new Set(out.matches.map((m) => m.number)).size !== out.matches.length ||
      out.matches.some((m) => !input.candidates.some((c) => c.number === m.number)))
  )
    return null
  if ('evidence' in out) {
    if (!('categories' in input)) return null
    if (!supported(input, out) || /\d/.test(out.title + out.observation + out.action)) return null
  }
  return out as Result<F>
}

export const labels: Record<string, string> = {
  worry: '고민',
  comments: '작성자 없는 의견',
  product: '상품',
  decision: '결정',
  style: '문체',
  reason: '이유',
  feeling: '감정',
  result: '경험',
  category: '분야',
  candidates: '후보',
  number: '임시 번호',
  excerpt: '발췌',
  months: '월별 건수',
  categories: '분야별 집계',
  skipped: '보류',
  feelings: '감정별 선택 수 (감정 이름 제외)',
  skipMonths: '보류한 달 수',
  monthCount: '구매한 달 수',
  considered: '고민을 적은 재판 결정',
  positiveUse: '높은 평가와 긍정적 사용 회고',
  smallHappy: '중앙값 미만 구매 중 높은 평가',
  distributed: '최대 분야 지출 비중 40% 이하',
  uniqueItems: '서로 다른 상품·경험',
  fields: '기록한 분야 수',
  topPurchases: '가장 많이 구매한 분야',
  repeatedChoice: '같은 감정과 선택',
  bought: '구매',
  rated: '평가 수',
  average: '평균',
  purchases: '구매 수',
}

export function scopeKey(mode: Mode, feature: Feature, input: Input<Feature>) {
  return [mode, feature, Object.keys(input).sort().join(',')].join(':')
}

// Requests one browser may send to Gemini in a day.
export const AI_PER_DAY = 10
