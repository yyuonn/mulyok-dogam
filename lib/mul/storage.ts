import { month } from '../ai/monthly'
import { todayISO } from './format'
import { matchesDiary } from '../ai/cache'
import { cleanOutfit } from './outfit'
import { stickerFaces, stickers } from './stickers'
import { ASCII } from './ascii'
import { CATEGORIES, createInitialData, WORLDS } from './sample-data'
import type { AppData } from './types'

export const STORAGE_KEY = 'mulyok-dogam:v1'
type StorageAccess = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const string = (v: unknown) => typeof v === 'string'
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const decision = (v: unknown) => v === 'bought' || v === 'skipped'
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

function records(value: unknown, check: (item: Record<string, unknown>) => boolean) {
  return Array.isArray(value) && value.every((item) => record(item) && check(item))
}

function item(v: Record<string, unknown>) {
  return (
    string(v.id) &&
    string(v.title) &&
    number(v.price) &&
    string(v.worry) &&
    CATEGORIES.some((c) => c === v.category)
  )
}

export function restore(raw: string | null): AppData {
  const defaults = createInitialData()
  if (raw === null) return defaults
  const v: unknown = JSON.parse(raw)
  if (
    !record(v) ||
    v.version !== 1 ||
    typeof v.visited !== 'boolean' ||
    !WORLDS.some((w) => w.id === v.world) ||
    typeof v.tieQuipShown !== 'boolean' ||
    (v.writerUsage !== undefined &&
      !records(
        v.writerUsage,
        (r) =>
          string(r.source) && string(r.mode) && number(r.count) && Number.isInteger(r.count) && r.count >= 0,
      )) ||
    (v.aiResults !== undefined &&
      !records(
        v.aiResults,
        (r) =>
          string(r.feature) &&
          string(r.source) &&
          (r.mode === undefined || string(r.mode)) &&
          (r.through === undefined ||
            (typeof r.through === 'string' && /^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(r.through))) &&
          (r.sourceIds === undefined || (Array.isArray(r.sourceIds) && r.sourceIds.every(string))) &&
          string(r.request) &&
          number(r.createdAt),
      )) ||
    !records(v.trials, (t) => {
      const ctx = t.context
      return (
        item(t) &&
        string(t.createdAt) &&
        (t.decidedAt === undefined ||
          (typeof t.decidedAt === 'string' && /^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(t.decidedAt))) &&
        (t.sharedId === undefined || string(t.sharedId)) &&
        (t.sharedEvidence === undefined || string(t.sharedEvidence)) &&
        (t.sharedDecision === undefined || t.sharedDecision === null || decision(t.sharedDecision)) &&
        string(t.art) &&
        Object.hasOwn(ASCII, t.art) &&
        string(t.caseNo) &&
        (t.evidence === undefined ||
          records(t.evidence, (e) => string(e.diaryId) && string(e.title) && string(e.excerpt))) &&
        (t.clerkOutdated === undefined || typeof t.clerkOutdated === 'boolean') &&
        (t.review === undefined || string(t.review)) &&
        ['public', 'friends', 'private'].some((x) => x === t.visibility) &&
        (t.owner === 'me' || t.owner === 'other') &&
        typeof t.isExample === 'boolean' &&
        number(t.baseBuy) &&
        number(t.baseWait) &&
        (t.decision === null || decision(t.decision)) &&
        (t.myVote === null || t.myVote === 'buy' || t.myVote === 'wait') &&
        records(
          t.comments,
          (c) =>
            string(c.id) &&
            string(c.author) &&
            string(c.text) &&
            (c.mine === undefined || typeof c.mine === 'boolean') &&
            (c.createdAt === undefined || (number(c.createdAt) && Math.abs(c.createdAt) <= 8.64e15)),
        ) &&
        records(t.lines, (l) => string(l.speaker) && string(l.text)) &&
        (ctx === undefined ||
          (record(ctx) &&
            ['income', 'money', 'spending', 'emotion'].every((k) => {
              const field = ctx[k]
              return record(field) && string(field.value) && typeof field.show === 'boolean'
            })))
      )
    }) ||
    !records(
      v.diaries,
      (d) =>
        item(d) &&
        number(d.createdAt) &&
        string(d.date) &&
        (d.trialId === null || string(d.trialId)) &&
        typeof d.draft === 'boolean' &&
        decision(d.decision) &&
        (d.rating === null || number(d.rating)) &&
        (d.body === undefined || string(d.body)) &&
        (d.sticker === undefined || (string(d.sticker) && Object.hasOwn(stickers, d.sticker))) &&
        string(d.feeling) &&
        string(d.review) &&
        records(
          d.retros,
          (r) =>
            string(r.id) &&
            string(r.date) &&
            string(r.text) &&
            (r.createdAt === undefined || number(r.createdAt)),
        ),
    ) ||
    !records(
      v.criteria,
      (c) =>
        string(c.id) &&
        string(c.sourceDiaryId) &&
        string(c.text) &&
        number(c.createdAt) &&
        (c.updatedAt === undefined || number(c.updatedAt)) &&
        CATEGORIES.some((x) => x === c.category),
    ) ||
    (v.updatedAt !== undefined && !number(v.updatedAt)) ||
    (v.settings !== undefined &&
      !(
        record(v.settings) &&
        typeof v.settings.aiEnabled === 'boolean' &&
        record(v.settings.permissions) &&
        Object.values(v.settings.permissions).every((x) => typeof x === 'boolean')
      ))
  )
    throw new Error('Invalid saved data')
  const data = { ...defaults, ...v } as AppData
  const outfit = cleanOutfit(v.outfit)
  if (outfit) data.outfit = outfit
  else delete data.outfit
  // Older versions counted a pre-filled vote on the closed exhibition as the visitor's vote.
  const exhibition = data.trials.find((t) => t.id === 'exhibition' && t.isExample && t.decision)
  if (exhibition?.myVote === 'buy' && exhibition.baseBuy === 5) {
    exhibition.baseBuy += 1
    exhibition.myVote = null
  }
  // Older records have no decision day. The linked draft was created at that moment, and its date may have been edited.
  for (const trial of data.trials) {
    if (trial.owner !== 'me' || !trial.decision || trial.decidedAt) continue
    const drafted = data.diaries.find((d) => d.trialId === trial.id)?.createdAt
    if (drafted && drafted > 0 && drafted <= Date.now()) trial.decidedAt = todayISO(new Date(drafted))
  }
  for (const diary of data.diaries) {
    // The single person sticker was split into two.
    if ((diary.stickerFace as string) === 'person') diary.stickerFace = 'woman'
    if (diary.stickerFace && !Object.hasOwn(stickerFaces, diary.stickerFace)) delete diary.stickerFace
    diary.retros.sort((a, b) => a.date.localeCompare(b.date))
  }
  return data
}

// Keep the original snapshot until a user action successfully commits.
export function openStorage(storage: StorageAccess) {
  let raw = storage.getItem(STORAGE_KEY)
  let current = restore(raw)
  function checkSnapshot() {
    if (storage.getItem(STORAGE_KEY) !== raw) throw new Error('Storage changed')
  }
  return {
    get data() {
      return current
    },
    isCurrent() {
      try {
        checkSnapshot()
        return true
      } catch {
        return false
      }
    },
    save(change: (data: AppData) => AppData) {
      const next = { ...change(current), updatedAt: Date.now() }
      const unchanged = (id: string) => next.diaries.some((d) => d.id === id && current.diaries.includes(d))
      if (next.diaries !== current.diaries) {
        if (next.aiResults?.some((row) => row.feature === 'analysis')) {
          const snapshots = [current, next].map(
            (data) => new Map(data.diaries.filter((d) => !d.draft).map((d) => [d.id, d])),
          )
          const dates = snapshots.flatMap((snapshot, index) =>
            [...snapshot.values()].filter((d) => snapshots[1 - index].get(d.id) !== d).map((d) => d.date),
          )
          const today = todayISO()
          next.aiResults = next.aiResults.map((row) => {
            if (row.feature !== 'analysis' || !row.through || !row.result) return row
            const start = month(row.through, 2) + '-01'
            const end = row.source === today.slice(0, 7) && today > row.through ? today : row.through
            if (!dates.some((date) => date >= start && date <= end)) return row
            // Only retain enough information to offer a manual update for this month.
            return { ...row, request: '', sourceIds: undefined, result: null }
          })
        }
        next.trials = next.trials.map((t) =>
          t.evidence?.length ? { ...t, evidence: t.evidence.filter((e) => unchanged(e.diaryId)) } : t,
        )
        if (next.writerUsage)
          next.writerUsage = next.writerUsage.filter((row) => next.diaries.some((d) => d.id === row.source))
      }
      if (next.aiResults?.length) {
        next.aiResults = next.aiResults.filter((entry) => {
          if (!next.settings.aiEnabled) return false
          if (entry.feature === 'analysis') return !!entry.through
          if (entry.feature === 'diary') {
            if (next.diaries === current.diaries || unchanged(entry.source)) return true
            const diary = next.diaries.find((d) => d.id === entry.source)
            return !!diary && matchesDiary(entry, diary)
          }
          const trial = next.trials.find((t) => t.id === entry.source)
          const before = current.trials.find((t) => t.id === entry.source)
          if (!trial || !before) return false
          return entry.feature === 'clerk'
            ? before.comments === trial.comments && trial.worry === before.worry
            : entry.feature === 'witness' &&
                before.title === trial.title &&
                before.worry === trial.worry &&
                before.category === trial.category &&
                before.decision === trial.decision &&
                !!entry.sourceIds?.every(unchanged)
        })
      }
      const encoded = JSON.stringify(next)
      checkSnapshot()
      storage.setItem(STORAGE_KEY, encoded)
      raw = encoded
      current = next
      return current
    },
    reset() {
      checkSnapshot()
      storage.removeItem(STORAGE_KEY)
      raw = null
      current = createInitialData()
      return current
    },
  }
}
