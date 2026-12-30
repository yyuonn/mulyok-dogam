import { blockedText, cleanText } from '../guestbook/rules'
import { CATEGORIES } from '../mul/sample-data'
import type { Category, Decision, Vote } from '../mul/types'

export interface SharedInput {
  title: string
  price: number
  category: Category
  worry: string
}

export interface SharedTrial extends SharedInput {
  id: string
  decision: Decision | null
  createdAt: string
  mine: boolean
  buy: number
  wait: number
  myVote: Vote | null
  comments: number
  // Only the owner still receives a hidden trial.
  hidden: boolean
  reported: boolean
}

export interface SharedComment {
  id: string
  message: string
  createdAt: string
  mine: boolean
  hidden: boolean
  reported: boolean
}

export const SHARED_LIST_LIMIT = 50
export const SHARED_PER_DAY = 5
export const VOTES_PER_MINUTE = 200
export const COMMENT_LIMIT = 120
export const COMMENT_LIST_LIMIT = 100
export const COMMENTS_PER_DAY = 30
export const REPORTS_PER_DAY = 20
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

// Returns only the four fields that may become public, whatever else the input carries.
export function checkShared(raw: unknown): { input: SharedInput } | { error: string } {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  if (typeof v.title !== 'string' || typeof v.worry !== 'string') return { error: '상품명과 고민을 적어 주세요.' }
  const title = cleanText(v.title)
  const worry = cleanText(v.worry)
  const category = CATEGORIES.find((c) => c === v.category)
  if (!title || !worry || !category) return { error: '상품명, 분야와 고민을 적어 주세요.' }
  if ([...title].length > 40 || [...worry].length > 200) return { error: '상품명은 40자, 고민은 200자까지 공개할 수 있어요.' }
  if (typeof v.price !== 'number' || !Number.isSafeInteger(v.price) || v.price < 1) return { error: '가격을 확인해 주세요.' }
  const error = blockedText(title) ?? blockedText(worry)
  return error ? { error } : { input: { title, price: v.price, category, worry } }
}

export function checkComment(raw: unknown): { message: string } | { error: string } {
  const message = typeof raw === 'string' ? cleanText(raw) : ''
  if (!message) return { error: '의견을 적어 주세요.' }
  if ([...message].length > COMMENT_LIMIT) return { error: `${COMMENT_LIMIT}자까지 쓸 수 있어요.` }
  const error = blockedText(message)
  return error ? { error } : { message }
}
