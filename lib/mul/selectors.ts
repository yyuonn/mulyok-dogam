import { CATEGORIES } from './sample-data'
import type { AppData, ArtKey, Category, Criterion, Diary, Trial } from './types'

export const voteCounts = (t: Trial) => ({
  buy: t.baseBuy + (t.myVote === 'buy' ? 1 : 0),
  wait: t.baseWait + (t.myVote === 'wait' ? 1 : 0),
})

const byNewest = (a: Diary, b: Diary) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt

export function savedDiaries(data: AppData) {
  const unique = new Map<string, Diary>()
  for (const diary of data.diaries) {
    if (!diary.draft && !unique.has(diary.id)) unique.set(diary.id, diary)
  }
  return [...unique.values()].sort(byNewest)
}

export function clerkArt(count: number) {
  return count >= 3 ? 'walletGlasses' : 'wallet'
}

function sum(items: Diary[]) {
  return items.reduce((total, item) => total + item.price, 0)
}

function summarize(items: Diary[]) {
  const rated = items.filter((d) => d.rating !== null)
  return {
    items,
    count: items.length,
    spend: sum(items),
    ratedCount: rated.length,
    avg: rated.length ? rated.reduce((total, d) => total + (d.rating ?? 0), 0) / rated.length : null,
  }
}

export function computeStats(data: AppData) {
  const saved = savedDiaries(data)
  const bought = saved.filter((d) => d.decision === 'bought')
  const skipped = saved.filter((d) => d.decision === 'skipped')
  const byCategory = CATEGORIES.map((category) => ({
    category,
    ...summarize(bought.filter((d) => d.category === category)),
  }))
  const feelings = new Map<string, Diary[]>()
  for (const diary of bought) {
    const label = diary.feeling.trim()
    if (!label) continue
    const group = feelings.get(label)
    if (group) group.push(diary)
    else feelings.set(label, [diary])
  }
  const byFeeling = [...feelings].map(([feeling, items]) => ({ feeling, ...summarize(items) }))
  const reviews = bought.filter((d) => d.review.trim() && d.rating !== null)
  const { spend, ratedCount, avg } = summarize(bought)
  return {
    saved,
    bought,
    skipped,
    spend,
    ratedCount,
    avg,
    skippedTotal: sum(skipped),
    byCategory,
    byFeeling,
    highReviews: reviews.filter((d) => d.rating === 4 || d.rating === 5),
    lowReviews: reviews.filter((d) => d.rating === 1 || d.rating === 2),
  }
}

export const newestCriteria = (criteria: Criterion[]) =>
  [...criteria].sort((a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt))

export type Memo =
  | { kind: 'criterion'; criterion: Criterion; source?: Diary; zipper: boolean }
  | { kind: 'note'; label: string; text: string; date: string; source: Diary }
  | null

export function memoFor(d: AppData, category: Category | ''): Memo {
  if (!category) return null
  const criterion = newestCriteria(d.criteria).find((c) => c.category === category)
  const saved = savedDiaries(d)
  if (criterion) {
    const source = saved.find((x) => x.id === criterion.sourceDiaryId)
    return { kind: 'criterion', criterion, source, zipper: source?.trialId === 'bag' }
  }
  let latest: Memo = null
  let latestTime = 0
  for (const diary of saved) {
    if (diary.category !== category) continue
    if (
      diary.decision === 'bought' &&
      diary.review.trim() &&
      (!latest || diary.date > latest.date || (diary.date === latest.date && diary.createdAt > latestTime))
    ) {
      latest = { kind: 'note', label: '지난 후기', text: diary.review, date: diary.date, source: diary }
      latestTime = diary.createdAt
    }
    for (const retro of diary.retros) {
      const time = retro.createdAt ?? diary.createdAt
      if (
        !retro.text.trim() ||
        (latest && (retro.date < latest.date || (retro.date === latest.date && time < latestTime)))
      )
        continue
      latest = { kind: 'note', label: '지난 회고', text: retro.text, date: retro.date, source: diary }
      latestTime = time
    }
  }
  return latest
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
