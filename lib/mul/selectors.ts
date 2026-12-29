import { CATEGORIES } from './sample-data'
import type { AppData, ArtKey, Category, Criterion, Diary, Trial } from './types'

export const voteCounts = (t: Trial) => ({
  buy: t.baseBuy + (t.myVote === 'buy' ? 1 : 0),
  wait: t.baseWait + (t.myVote === 'wait' ? 1 : 0),
})

const byNewest = (a: Diary, b: Diary) =>
  b.date.localeCompare(a.date) || b.createdAt - a.createdAt

export const savedDiaries = (d: AppData) => d.diaries.filter((x) => !x.draft).sort(byNewest)

export function computeStats(d: AppData) {
  const saved = savedDiaries(d)
  const bought = saved.filter((x) => x.decision === 'bought')
  const skipped = saved.filter((x) => x.decision === 'skipped')
  const sum = (list: Diary[]) => list.reduce((acc, x) => acc + x.price, 0)
  const byCategory = CATEGORIES.map((category) => {
    const items = bought.filter((x) => x.category === category)
    const rated = items.filter((x) => x.rating !== null)
    const avg = rated.length
      ? rated.reduce((acc, x) => acc + (x.rating ?? 0), 0) / rated.length
      : null
    return { category, count: items.length, spend: sum(items), ratedCount: rated.length, avg }
  })
  return { saved, bought, skipped, spend: sum(bought), skippedTotal: sum(skipped), byCategory }
}

export type Memo =
  | { kind: 'criterion'; criterion: Criterion; source?: Diary; zipper: boolean }
  | { kind: 'note'; label: string; text: string; date: string; source: Diary }
  | null

export function memoFor(d: AppData, category: Category | ''): Memo {
  if (!category) return null
  const criterion = d.criteria
    .filter((c) => c.category === category)
    .sort((a, b) => b.createdAt - a.createdAt)[0]
  if (criterion) {
    const source = d.diaries.find((x) => x.id === criterion.sourceDiaryId)
    return { kind: 'criterion', criterion, source, zipper: source?.trialId === 'bag' }
  }
  const candidates = savedDiaries(d)
    .filter((x) => x.category === category)
    .sort((a, b) => b.createdAt - a.createdAt)
  for (const diary of candidates) {
    const retro = diary.retros[diary.retros.length - 1]
    if (retro) return { kind: 'note', label: '지난 회고', text: retro.text, date: retro.date, source: diary }
    if (diary.review.trim())
      return { kind: 'note', label: '지난 후기', text: diary.review, date: diary.date, source: diary }
  }
  return null
}

export function artFor(title: string, category: Category): ArtKey {
  if (title.includes('가방')) return 'bag'
  if (title.includes('헤드폰') || title.includes('이어폰')) return 'headphones'
  if (title.includes('티켓') || title.includes('전시') || title.includes('관람')) return 'ticket'
  if (title.includes('텀블러') || title.includes('컵')) return 'cup'
  if (title.includes('지갑')) return 'wallet'
  const map: Record<Category, ArtKey> = {
    패션: 'bag',
    전자기기: 'headphones',
    식비: 'cup',
    취미: 'ticket',
    기타: 'box',
  }
  return map[category]
}
