import { restore } from '../lib/mul/storage'
import { createInitialData } from '../lib/mul/sample-data'
import { readFileSync } from "node:fs"
import type { AppData, Diary } from '../lib/mul/types'

export const fixedDate = new Date(2026, 11, 29, 12)
export const fresh = createInitialData

export function ticket(): Diary {
  return {
    id: 'ticket-demo', trialId: null, title: '전시 티켓', category: '취미',
    date: '2026-12-28', price: 12000, decision: 'bought', rating: 5,
    worry: '', feeling: '', review: '앉아서 그림을 봤다.', retros: [],
    draft: false, createdAt: fixedDate.getTime() - 86400000,
  }
}

export function returningV1(): AppData {
  return restore(rawV1())
}

export function rawV1(): string {
  return readFileSync('tests/returning-v1.json', 'utf8')
}
