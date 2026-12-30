import { EVIDENCE_LIMIT, EXCERPT_LIMIT } from '../court/rules'
import { blockedText } from '../guestbook/rules'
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
  if (!text || sensitive(text) || blockedText(text)) return null
  return {
    date: retro?.date ?? d.date,
    excerpt: Array.from(text).slice(0, 60).join(''),
    kind: retro ? '회고' : d.decision === 'bought' ? '후기' : '한 줄 생각',
  }
}

const head = (text: string) => Array.from(text).slice(0, 60).join('')

// Whole sentences of one diary that its owner may pick as evidence, starting with the newest note.
export function excerpts(d: Diary): string[] {
  const lines = [d.retros.at(-1)?.text ?? '', d.review, d.body]
    .flatMap((text) => (text ?? '').split(/(?<=[.!?…])\s+|\n+/))
    .map((line) => line.trim())
    .filter((line) => line && !sensitive(line) && !blockedText(line))
    .flatMap((line) => {
      const chars = Array.from(line)
      return Array.from({ length: Math.ceil(chars.length / EXCERPT_LIMIT) }, (_, i) =>
        chars.slice(i * EXCERPT_LIMIT, (i + 1) * EXCERPT_LIMIT).join('').trim(),
      )
    })
  return [...new Set(lines.filter(Boolean))]
}

// The AI witness quotes the first 60 characters, and so did lines picked before whole sentences were offered.
function fromDiary(d: Diary, excerpt: string) {
  const lines = excerpts(d)
  return lines.includes(excerpt) || quote(d)?.excerpt === excerpt || lines.some((line) => head(line) === excerpt)
}

// Diaries that can be offered as evidence on this trial, newest first.
export const evidenceChoices = (data: AppData, trialId?: string) =>
  savedDiaries(data)
    .filter((d) => (!trialId || d.trialId !== trialId) && !sensitive(d.title) && !blockedText(d.title))
    .map((diary) => ({ diary, lines: excerpts(diary) }))
    .filter((x) => x.lines.length)
    .sort((a, b) => b.diary.date.localeCompare(a.diary.date))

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
  return validEvidence(data, trial.evidence ?? [])
}

// Drops lines whose diary was changed or deleted after they were picked.
export function validEvidence(data: AppData, items: Evidence[]): Evidence[] {
  return items
    .filter((item) => {
      const diary = data.diaries.find((d) => d.id === item.diaryId && !d.draft)
      return diary && diary.title === item.title && fromDiary(diary, item.excerpt)
    })
    .slice(0, EVIDENCE_LIMIT)
}

// What others may see of it, and the form in which a trial remembers what they already see.
export const evidenceShown = (data: AppData, trial: Trial) =>
  publicEvidence(data, trial).map(({ title, excerpt }) => ({ title, excerpt }))
export const evidenceKey = (data: AppData, trial: Trial) => JSON.stringify(evidenceShown(data, trial))

// Trials published before evidence was public may hold lines that were confirmed only for the local preview.
// Those lines are dropped, never published, when the owner submits a new one.
export function submitEvidence(data: AppData, trialId: string, item: Evidence): AppData {
  const old = data.trials.some((t) => t.id === trialId && t.sharedId && t.sharedEvidence === undefined)
  const base = old
    ? {
        ...data,
        trials: data.trials.map((t) => (t.id === trialId ? { ...t, evidence: [], sharedEvidence: '[]' } : t)),
      }
    : data
  const next = setEvidence(base, trialId, item, true)
  return next === base ? data : next
}

// Replaces everything submitted with the lines the owner has just confirmed.
export function replaceEvidence(data: AppData, trialId: string, items: Evidence[]): AppData {
  const trial = data.trials.find((t) => t.id === trialId && t.owner === 'me' && t.visibility !== 'private' && !t.decision)
  if (!trial || publicEvidence(data, { ...trial, evidence: items }).length !== items.length) return data
  const next = { ...trial, evidence: items, ...(trial.sharedId && { sharedEvidence: trial.sharedEvidence ?? '[]' }) }
  return { ...data, trials: data.trials.map((t) => (t === trial ? next : t)) }
}

// Lines of one diary are shown together under its title.
export function groupEvidence(items: Pick<Evidence, 'title' | 'excerpt'>[]) {
  const groups = new Map<string, string[]>()
  for (const { title, excerpt } of items) groups.set(title, [...(groups.get(title) ?? []), excerpt])
  return [...groups].map(([title, lines]) => ({ title, lines }))
}

export function setEvidence(data: AppData, trialId: string, item: Evidence, publish: boolean): AppData {
  const trial = data.trials.find((t) => t.id === trialId && t.owner === 'me' && t.visibility !== 'private')
  if (!trial) return data
  const rest = publicEvidence(data, trial).filter((e) => e.diaryId !== item.diaryId || e.excerpt !== item.excerpt)
  const evidence = publish ? [...rest, item] : rest
  if (
    publish &&
    (trial.decision ||
      evidence.length > EVIDENCE_LIMIT ||
      publicEvidence(data, { ...trial, evidence }).length !== evidence.length)
  )
    return data
  return { ...data, trials: data.trials.map((t) => (t === trial ? { ...trial, evidence } : t)) }
}
