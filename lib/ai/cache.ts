import type { AiResult, AppData, Diary } from '../mul/types'
import type { Mode } from './contracts'

export const WRITER_LIMIT = 3

export function writerUses(data: AppData, source: string, mode: Mode) {
  return data.writerUsage?.find((row) => row.source === source && row.mode === mode)?.count ?? 0
}

// The editor reserves an ID before saving. Keep just one unsaved writing session.
export function cacheResult(data: AppData, entry: AiResult, mode: Mode): AppData {
  const writer = entry.feature === 'diary'
  const known = (source: string) => source === entry.source || data.diaries.some((d) => d.id === source)
  const retained = (data.aiResults ?? []).filter((row) => {
    if (row.feature !== entry.feature) return true
    if (entry.feature === 'analysis' && row.mode && row.mode !== mode) return true
    if (writer && !known(row.source)) return false
    return row.source !== entry.source || (writer && row.request !== entry.request)
  })
  // Monthly reports must survive unrelated requests in the short-lived result cache.
  const entries = [entry, ...retained]
  const aiResults = [
    ...entries.filter((r) => r.feature === 'analysis'),
    ...entries.filter((r) => r.feature !== 'analysis').slice(0, 32),
  ]
  if (entry.feature === 'clerk')
    return {
      ...data,
      aiResults,
      trials: data.trials.map((t) =>
        t.id === entry.source && t.clerkOutdated ? { ...t, clerkOutdated: false } : t,
      ),
    }
  if (!writer) return { ...data, aiResults }
  const count = writerUses(data, entry.source, mode) + 1
  if (count > WRITER_LIMIT) return data
  const previous = (data.writerUsage ?? []).filter(
    (row) => known(row.source) && (row.source !== entry.source || row.mode !== mode),
  )
  return { ...data, aiResults, writerUsage: [{ source: entry.source, mode, count }, ...previous] }
}

export function matchesDiary(entry: AiResult, d: Diary) {
  try {
    const [, input] = JSON.parse(entry.request)
    return (
      input.product === d.title &&
      input.decision === d.decision &&
      (input.reason ?? '') === d.worry &&
      (input.feeling ?? '') === d.feeling &&
      (input.result ?? '') === d.review
    )
  } catch {
    return false
  }
}
