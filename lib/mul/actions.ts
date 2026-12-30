import { todayISO, uid } from './format'
import { artFor } from './selectors'
import type {
  AppData,
  Category,
  Criterion,
  Decision,
  Diary,
  Trial,
  TrialContext,
  Visibility,
  Vote,
} from './types'

const mapTrial = (d: AppData, id: string, fn: (t: Trial) => Trial): AppData => ({
  ...d,
  trials: d.trials.map((t) => (t.id === id ? fn(t) : t)),
})

function canParticipate(t: Trial) {
  return t.owner === 'other' && !t.decision && t.visibility !== 'private'
}

export const voteTrial = (d: AppData, id: string, vote: Vote) =>
  mapTrial(d, id, (t) => (canParticipate(t) ? { ...t, myVote: vote } : t))

export function addComment(d: AppData, id: string, text: string) {
  const value = text.trim()
  if (!value) return d
  return mapTrial(d, id, (t) => {
    if (!canParticipate(t)) return t
    const comment = { id: uid('c'), author: '나', text: value, mine: true, createdAt: Date.now() }
    const summarized = d.aiResults?.some((r) => r.feature === 'clerk' && r.source === id)
    return { ...t, comments: [...t.comments, comment], clerkOutdated: !!(summarized || t.clerkOutdated) }
  })
}

export function decideTrial(d: AppData, trialId: string, decision: Decision, diaryId: string): AppData {
  const trial = d.trials.find((t) => t.id === trialId)
  if (!trial || trial.owner !== 'me' || trial.decision) return d
  const hasDraft = d.diaries.some((x) => x.trialId === trialId)
  const draft: Diary = {
    id: diaryId,
    trialId,
    title: trial.title,
    price: trial.price,
    category: trial.category,
    date: todayISO(),
    decision,
    worry: trial.worry,
    rating: null,
    feeling: '',
    review: '',
    retros: [],
    draft: true,
    createdAt: Date.now(),
  }
  return {
    ...mapTrial(d, trialId, (t) => ({ ...t, decision, decidedAt: draft.date })),
    diaries: hasDraft ? d.diaries : [draft, ...d.diaries],
  }
}

export function saveDiary(d: AppData, diary: Diary): AppData {
  const exists = d.diaries.some((x) => x.id === diary.id)
  if (diary.trialId && d.diaries.some((x) => x.trialId === diary.trialId && x.id !== diary.id)) return d
  const saved = diary.decision === 'skipped' ? { ...diary, rating: null } : diary
  return {
    ...(diary.trialId && !diary.draft
      ? mapTrial(d, diary.trialId, (t) => ({ ...t, decision: diary.decision }))
      : d),
    diaries: exists ? d.diaries.map((x) => (x.id === diary.id ? saved : x)) : [saved, ...d.diaries],
  }
}

export function deleteDiary(d: AppData, id: string): AppData {
  return { ...d, diaries: d.diaries.filter((item) => item.id !== id) }
}

export function addRetro(d: AppData, diaryId: string, text: string): AppData {
  if (!text.trim()) return d
  const retro = { id: uid('r'), date: todayISO(), createdAt: Date.now(), text: text.trim() }
  return {
    ...d,
    diaries: d.diaries.map((x) =>
      x.id === diaryId && !x.draft
        ? { ...x, retros: [...x.retros, retro].sort((a, b) => a.date.localeCompare(b.date)) }
        : x,
    ),
  }
}

export function addCriterion(d: AppData, c: Criterion): AppData {
  const source = d.diaries.find((item) => item.id === c.sourceDiaryId && !item.draft)
  if (!source || !c.text.trim() || d.criteria.some((item) => item.id === c.id)) return d
  return { ...d, criteria: [{ ...c, text: c.text.trim(), category: source.category }, ...d.criteria] }
}

export function editCriterion(d: AppData, id: string, text: string): AppData {
  const current = d.criteria.find((item) => item.id === id)
  if (!current || !text.trim()) return d
  const edited = { ...current, text: text.trim(), updatedAt: Date.now() }
  return { ...d, criteria: [edited, ...d.criteria.filter((c) => c.id !== id)] }
}

export function deleteCriterion(d: AppData, id: string): AppData {
  return { ...d, criteria: d.criteria.filter((c) => c.id !== id) }
}

export interface NewTrialInput {
  title: string
  price: number
  category: Category
  worry: string
  visibility: Visibility
  context: TrialContext
}

export function hideContext(context: TrialContext): TrialContext {
  return {
    money: { ...context.money, show: false },
    income: { ...context.income, show: false },
    spending: { ...context.spending, show: false },
    emotion: { ...context.emotion, show: false },
  }
}

function trialFields(input: NewTrialInput) {
  return {
    title: input.title,
    price: input.price,
    worry: input.worry,
    category: input.category,
    visibility: input.visibility,
    art: artFor(input.title, input.category),
    context: input.visibility === 'private' ? hideContext(input.context) : input.context,
  }
}

export function postTrial(d: AppData, id: string, input: NewTrialInput): AppData {
  const year = todayISO().slice(0, 4)
  const last = d.trials.reduce((max, t) => {
    const [prefix, serial] = t.caseNo.split('-')
    return prefix === year ? Math.max(max, Number(serial) || 0) : max
  }, 420)
  const trial: Trial = {
    ...trialFields(input),
    id,
    caseNo: `${year}-${String(last + 1).padStart(4, '0')}`,
    lines: [],
    owner: 'me',
    isExample: false,
    baseBuy: 0,
    baseWait: 0,
    myVote: null,
    comments: [],
    decision: null,
    createdAt: todayISO(),
  }
  return { ...d, trials: [trial, ...d.trials] }
}

// Links a trial to its public copy, or removes the link when sharedId is null.
export const linkShared = (d: AppData, id: string, sharedId: string | null, evidence = '[]') =>
  mapTrial(d, id, (t) => ({
    ...t,
    sharedId: sharedId ?? undefined,
    sharedDecision: sharedId ? null : undefined,
    sharedEvidence: sharedId ? evidence : undefined,
  }))

export const markSharedEvidence = (d: AppData, id: string, evidence: string) =>
  mapTrial(d, id, (t) => (t.sharedId ? { ...t, sharedEvidence: evidence } : t))

export const markSharedDecision = (d: AppData, id: string, decision: Decision | null) =>
  mapTrial(d, id, (t) => (t.sharedId ? { ...t, sharedDecision: decision } : t))

function editableTrial(d: AppData, id: string) {
  return d.trials.some((t) => t.id === id && t.owner === 'me' && !t.isExample)
}

export function editTrial(d: AppData, id: string, input: NewTrialInput): AppData {
  // Others may already be answering the published text.
  if (!editableTrial(d, id) || d.trials.some((t) => t.id === id && t.sharedId)) return d
  const { title, price, category, worry } = input
  return {
    ...mapTrial(d, id, (t) => ({
      ...t,
      ...trialFields(input),
      evidence: keepsEvidence(t, input) ? t.evidence : undefined,
    })),
    diaries: d.diaries.map((item) =>
      item.trialId === id && item.draft ? { ...item, title, price, category, worry } : item,
    ),
  }
}

export function deleteTrial(d: AppData, id: string): AppData {
  if (!editableTrial(d, id)) return d
  return {
    ...d,
    trials: d.trials.filter((t) => t.id !== id),
    diaries: d.diaries
      .filter((item) => item.trialId !== id || !item.draft)
      .map((item) => (item.trialId === id ? { ...item, trialId: null } : item)),
  }
}

export function keepsEvidence(
  t: Trial,
  input: Pick<NewTrialInput, 'visibility' | 'title' | 'category' | 'worry'>,
) {
  return (
    input.visibility !== 'private' &&
    t.visibility === input.visibility &&
    t.title === input.title &&
    t.category === input.category &&
    t.worry === input.worry
  )
}
