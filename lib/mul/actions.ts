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

export const voteTrial = (d: AppData, id: string, vote: Vote) =>
  mapTrial(d, id, (t) => (t.decision ? t : { ...t, myVote: vote }))

export const addComment = (d: AppData, id: string, text: string) =>
  mapTrial(d, id, (t) => ({
    ...t,
    comments: [...t.comments, { id: uid('c'), author: '나', text, mine: true }],
  }))

export function decideTrial(d: AppData, trialId: string, decision: Decision, diaryId: string): AppData {
  const trial = d.trials.find((t) => t.id === trialId)
  if (!trial || trial.decision) return d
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
    ...mapTrial(d, trialId, (t) => ({ ...t, decision })),
    diaries: hasDraft ? d.diaries : [draft, ...d.diaries],
  }
}

export function saveDiary(d: AppData, diary: Diary): AppData {
  const exists = d.diaries.some((x) => x.id === diary.id)
  return {
    ...d,
    diaries: exists ? d.diaries.map((x) => (x.id === diary.id ? diary : x)) : [diary, ...d.diaries],
  }
}

export const addRetro = (d: AppData, diaryId: string, text: string): AppData => ({
  ...d,
  diaries: d.diaries.map((x) =>
    x.id === diaryId ? { ...x, retros: [...x.retros, { id: uid('r'), date: todayISO(), text }] } : x,
  ),
})

export const addCriterion = (d: AppData, c: Criterion): AppData => ({
  ...d,
  criteria: [c, ...d.criteria],
})

export interface NewTrialInput {
  title: string
  price: number
  category: Category
  worry: string
  visibility: Visibility
  context: TrialContext
}

export function postTrial(d: AppData, id: string, input: NewTrialInput): AppData {
  const mine = d.trials.filter((t) => t.owner === 'me').length
  const trial: Trial = {
    id,
    caseNo: `2026-${String(421 + mine).padStart(4, '0')}`,
    title: input.title,
    price: input.price,
    category: input.category,
    worry: input.worry,
    art: artFor(input.title, input.category),
    lines: [],
    owner: 'me',
    isExample: false,
    baseBuy: 0,
    baseWait: 0,
    myVote: null,
    comments: [],
    decision: null,
    visibility: input.visibility,
    context: input.context,
    createdAt: todayISO(),
  }
  return { ...d, trials: [trial, ...d.trials] }
}
