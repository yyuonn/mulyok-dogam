import { savedDiaries } from '../mul/selectors'
import type { AppData, Diary, Evidence, Trial } from '../mul/types'
import { sensitive, type Input } from './contracts'
import { month } from './monthly'
export { analysisInput } from './monthly'

function words(text: string) {
  return new Set(
    text
      .toLowerCase()
      .match(/[\p{L}\p{N}]{2,}/gu)
      ?.map((word) => word.replace(/(?<=.{2})(?:으로|에서|이랑|을|를|이|가|에|은|는|과|와|도)$/u, ''))
      .filter((w) => !['이번', '지난', '다시', '매일', '정말', '너무', '하고', '살까', '있어'].includes(w)),
  )
}

function quote(d: Diary) {
  const retro = d.retros.at(-1)
  const text = (retro?.text || d.review).trim()
  if (!text || sensitive(text)) return null
  return {
    date: retro?.date ?? d.date,
    excerpt: Array.from(text).slice(0, 60).join(''),
    kind: retro ? '회고' : d.decision === 'bought' ? '후기' : '한 줄 생각',
  }
}

export function witnessInput(data: AppData, trial: Trial, today: string) {
  const start = month(today, 3) + '-01'
  const saved = savedDiaries(data).filter((d) => d.trialId !== trial.id)
  const terms = words(trial.title + ' ' + trial.worry)
  const sources = saved
    .flatMap((diary) => {
      if (diary.date < start || diary.date > today) return []
      const note = quote(diary)
      if (!note || note.date > today) return []
      const available = words([diary.title, diary.worry, note.excerpt].join(' '))
      const overlap = [...terms].filter((w) => available.has(w)).length
      const score = (trial.category === diary.category ? 1 : 0) + overlap * 2
      return score ? [{ diary, ...note, score }] : []
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
  const candidates = sources.map(({ diary, excerpt }, i) => ({
    number: i + 1,
    decision: diary.decision,
    excerpt,
  }))
  const input: Input<'witness'> = {
    product: trial.title,
    category: trial.category,
    ...(trial.worry.trim() ? { worry: trial.worry } : {}),
    candidates,
  }
  return { input, sources, start, hasRecords: !!saved.length }
}

export function publicEvidence(data: AppData, trial: Trial): Evidence[] {
  if (trial.visibility === 'private' || trial.owner !== 'me') return []
  return (trial.evidence ?? [])
    .filter((item) => {
      const diary = data.diaries.find((d) => d.id === item.diaryId && !d.draft)
      return diary && diary.title === item.title && quote(diary)?.excerpt === item.excerpt
    })
    .slice(0, 3)
}

export function setEvidence(data: AppData, trialId: string, item: Evidence, publish: boolean): AppData {
  const trial = data.trials.find((t) => t.id === trialId && t.owner === 'me' && t.visibility !== 'private')
  if (!trial) return data
  const rest = publicEvidence(data, trial).filter((e) => e.diaryId !== item.diaryId)
  const evidence = publish ? [...rest, item] : rest
  if (
    publish &&
    (trial.decision ||
      evidence.length > 3 ||
      publicEvidence(data, { ...trial, evidence }).length !== evidence.length)
  )
    return data
  return { ...data, trials: data.trials.map((t) => (t === trial ? { ...trial, evidence } : t)) }
}
