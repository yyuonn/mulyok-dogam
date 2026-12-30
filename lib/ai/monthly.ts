import { computeStats } from '../mul/selectors'
import type { AiResult, AppData, Diary } from '../mul/types'
import { inputs, validateResult, type Input, type Mode, type Result } from './contracts'
import { dominantFeeling } from './profile'

export function month(today: string, offset: number) {
  const [year, m] = today.split('-').map(Number)
  return new Date(Date.UTC(year, m - 1 - offset, 1)).toISOString().slice(0, 7)
}

const monthsUsed = (items: Diary[]) => new Set(items.map((d) => d.date.slice(0, 7))).size
const percent = (count: number, total: number) => (total ? Math.round((count * 100) / total) : 0)

function usedOften(d: Diary, through: string) {
  if ((d.rating ?? 0) < 4) return false
  const latest = d.retros
    .filter((r) => r.date <= through)
    .at(-1)
    ?.text.trim()
  return (
    !!latest &&
    /(?:잘|꾸준히|매일|자주|계속)\s*(?:쓰|쓴|썼|사용|활용|이용|입|신|메)|유용했|유용하|도움이 됐/.test(
      latest,
    ) &&
    !/않|못|안\s|없|아니|지만|후회/.test(latest)
  )
}

export function monthlySummary(data: AppData, through: string) {
  const period = [2, 1, 0].map((n) => month(through, n))
  const start = period[0] + '-01'
  const stats = computeStats({
    ...data,
    diaries: data.diaries.filter((d) => d.date >= start && d.date <= through),
  })
  const { saved, bought, skipped, byCategory } = stats
  const months = period.map((m) => saved.filter((d) => d.date.startsWith(m)).length)
  const missing = period.filter((_, i) => months[i] === 0)
  const needed = Math.max(0, 15 - saved.length)
  const groups = new Map<string, Diary[]>()
  for (const d of saved) {
    const label = d.feeling.trim()
    if (!label) continue
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label)!.push(d)
  }
  const feelings = [...groups].map(([label, items]) => {
    const bought = items.filter((d) => d.decision === 'bought').length
    return { label, items, bought, skipped: items.length - bought }
  })
  const prices = bought.map((d) => d.price).sort((a, b) => a - b)
  const middle = Math.floor(prices.length / 2)
  const median = !prices.length
    ? 0
    : prices.length % 2
      ? prices[middle]
      : (prices[middle - 1] + prices[middle]) / 2
  const smallHappy = bought.filter((d) => d.price < median && (d.rating ?? 0) >= 4)
  const positiveUse = bought.filter((d) => usedOften(d, through))
  const considered = saved.filter((d) => d.trialId && d.worry.trim())
  const uniqueItems = [...new Map(saved.map((d) => [d.title.trim().toLowerCase(), d])).values()]
  const top = byCategory.reduce((a, b) => (a.count >= b.count ? a : b))
  const input: Input<'analysis'> = {
    months,
    categories: byCategory.map(({ category, count, items, ratedCount, avg }) => ({
      category,
      purchases: count,
      monthCount: monthsUsed(items),
      rated: ratedCount,
      average: avg === null ? null : Number(avg.toFixed(1)),
    })),
    skipped: skipped.length,
    skipMonths: monthsUsed(skipped),
    feelings: feelings.map(({ bought, skipped }) => ({ bought, skipped })),
    considered: considered.length,
    positiveUse: positiveUse.length,
    smallHappy: smallHappy.length,
    distributed: stats.spend > 0 && byCategory.every((c) => c.spend <= stats.spend * 0.4),
    uniqueItems: uniqueItems.length,
    fields: new Set(saved.map((d) => d.category)).size,
  }
  const mood = dominantFeeling(input)
  const matched = mood && feelings[mood.index]
  const evidence: Record<Result<'analysis'>['evidence'], Diary[]> = {
    purchases: bought,
    skipped,
    rated: bought.filter((d) => d.rating !== null),
    topPurchases: top.items,
    considered,
    positiveUse,
    smallHappy,
    uniqueItems,
    repeatedChoice: matched ? matched.items.filter((d) => d.decision === mood.decision) : [],
  }
  return {
    input,
    start,
    through,
    period,
    missing,
    needed,
    eligible: !missing.length && !needed,
    stats,
    feelings,
    evidence,
    sourceIds: saved.map((d) => d.id),
    skipRate: percent(skipped.length, saved.length),
    shares: byCategory.map((c) => percent(c.count, bought.length)),
    topCategory: top.category,
    matchedFeeling: matched?.label,
  }
}

export type MonthlySummary = ReturnType<typeof monthlySummary>

export function analysisInput(data: AppData, today: string) {
  return monthlySummary(data, today).input
}

export function readReport(data: AppData, entry: AiResult, mode: Mode, today: string) {
  const end = entry.through
  if (
    !end ||
    entry.mode !== mode ||
    end > today ||
    entry.feature !== 'analysis' ||
    entry.source !== end.slice(0, 7) ||
    !entry.result
  )
    return null
  const summary = monthlySummary(data, end)
  const parsed = inputs.analysis.safeParse(summary.input)
  if (!parsed.success) return null
  if (entry.request !== JSON.stringify([mode, parsed.data, end, summary.sourceIds])) return null
  // An already saved future-dated diary can enter the current window without a storage write.
  if (
    end < today &&
    entry.source === today.slice(0, 7) &&
    data.diaries.some((d) => !d.draft && d.date > end && d.date <= today)
  )
    return null
  const result = validateResult('analysis', summary.input, entry.result)
  return result ? { summary, result } : null
}
