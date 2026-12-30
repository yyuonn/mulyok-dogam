import type { Outfit } from './outfit'
import type { Sticker, StickerFace } from './stickers'

export type WorldId = 'court' | 'lab' | 'village' | 'museum' | 'inner'
export type Category = '패션' | '전자기기' | '식비' | '취미' | '기타'
export type Vote = 'buy' | 'wait'
export type Decision = 'bought' | 'skipped'
export type Visibility = 'public' | 'friends' | 'private'
export type ArtKey =
  | 'headphones'
  | 'wallet'
  | 'walletGlasses'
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
  createdAt?: number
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

export interface Evidence {
  diaryId: string
  title: string
  excerpt: string
}

export interface Trial {
  id: string
  evidence?: Evidence[]
  clerkOutdated?: boolean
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
  // Local day of the first decision. Diary edits and deletion never change it.
  decidedAt?: string
  // Set while the trial is published to everyone. sharedDecision is the result others can already see.
  sharedId?: string
  sharedDecision?: Decision | null
  // The evidence others can already see, as evidenceKey() writes it.
  sharedEvidence?: string
  createdAt: string
}

export interface Retro {
  id: string
  createdAt?: number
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
  body?: string
  sticker?: Sticker
  // Absent on stickers saved before other characters existed, which were all cats.
  stickerFace?: StickerFace
  retros: Retro[]
  draft: boolean
  createdAt: number
}

export interface Criterion {
  id: string
  text: string
  category: Category
  sourceDiaryId: string
  updatedAt?: number
  createdAt: number
}

export interface AppSettings {
  aiEnabled: boolean
  permissions: Record<string, boolean>
}

export interface AiResult {
  through?: string
  mode?: string
  sourceIds?: string[]
  feature: string
  source: string
  request: string
  result: unknown
  createdAt: number
}

export interface AppData {
  outfit?: Outfit
  aiResults?: AiResult[]
  writerUsage?: { source: string; mode: string; count: number }[]
  settings: AppSettings
  updatedAt: number
  version: 1
  visited: boolean
  world: WorldId
  trials: Trial[]
  diaries: Diary[]
  criteria: Criterion[]
  tieQuipShown: boolean
}
