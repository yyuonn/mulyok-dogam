export type WorldId = 'court' | 'lab' | 'village' | 'museum' | 'inner'
export type Category = '패션' | '전자기기' | '식비' | '취미' | '기타'
export type Vote = 'buy' | 'wait'
export type Decision = 'bought' | 'skipped'
export type Visibility = 'public' | 'friends' | 'private'
export type ArtKey =
  | 'headphones'
  | 'wallet'
  | 'tumblerBag'
  | 'lid'
  | 'bag'
  | 'ticket'
  | 'box'
  | 'cup'
  | 'zipper'
  | 'piggy'

export interface World {
  id: WorldId
  name: string
  space: string
  symbol: string
  enter: string
  tagline: string
  paper: string
}

export interface Comment {
  id: string
  author: string
  text: string
  mine?: boolean
}

export interface Line {
  speaker: string
  text: string
}

export interface ContextField {
  value: string
  show: boolean
}

export interface TrialContext {
  money: ContextField
  income: ContextField
  spending: ContextField
  emotion: ContextField
}

export interface Trial {
  id: string
  caseNo: string
  title: string
  price: number
  category: Category
  worry: string
  art: ArtKey
  lines: Line[]
  owner: 'other' | 'me'
  isExample: boolean
  baseBuy: number
  baseWait: number
  myVote: Vote | null
  comments: Comment[]
  decision: Decision | null
  review?: string
  visibility: Visibility
  context?: TrialContext
  createdAt: string
}

export interface Retro {
  id: string
  date: string
  text: string
}

export interface Diary {
  id: string
  trialId: string | null
  title: string
  price: number
  category: Category
  date: string
  decision: Decision
  worry: string
  rating: number | null
  feeling: string
  review: string
  retros: Retro[]
  draft: boolean
  createdAt: number
}

export interface Criterion {
  id: string
  text: string
  category: Category
  sourceDiaryId: string
  createdAt: number
}

export interface AppData {
  version: 1
  visited: boolean
  world: WorldId
  trials: Trial[]
  diaries: Diary[]
  criteria: Criterion[]
  tieQuipShown: boolean
}
