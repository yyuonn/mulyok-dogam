import { CATEGORIES } from './sample-data'
import type { CourtTab, DexTab, DiaryFilter, StackEntry, View } from './view'
import type { AppData } from './types'

// The open screen, kept for this tab only, so that a reload continues where the user was. Opening the site anew still starts at home.
const KEY = 'mulyok-dogam:screen'

export interface Screen {
  stack: StackEntry[]
  courtTab: CourtTab
  diaryFilter: DiaryFilter
  dexTab: DexTab
}

const PLAIN = ['home', 'worldHome', 'court', 'diary', 'dex', 'newTrial', 'museum', 'exampleTour', 'settings', 'dress', 'guestbook', 'account']

function restoreView(view: View | undefined, data: AppData): View | null {
  if (!view) return null
  const has = (list: { id: string }[], id: string) => list.some((x) => x.id === id)
  switch (view.name) {
    case 'trial':
    case 'trialEdit':
      return has(data.trials, view.id) ? view : null
    case 'diaryDetail':
      return has(data.diaries, view.id) ? view : null
    case 'diaryEdit':
      return !view.id || has(data.diaries, view.id) ? view : null
    case 'criterion':
      return has(data.diaries, view.diaryId) ? view : null
    case 'criterionEdit':
      return has(data.criteria, view.id) ? view : null
    case 'category':
      return CATEGORIES.includes(view.category) ? view : null
    default:
      // Only the name, so that a finished login is not announced again.
      return PLAIN.includes(view.name) ? ({ name: view.name } as View) : null
  }
}

export function parseScreen(raw: string | null, data: AppData): Screen | null {
  try {
    const saved = JSON.parse(raw ?? 'null') as Screen | null
    if (!saved || !Array.isArray(saved.stack)) return null
    const stack: StackEntry[] = []
    for (const entry of saved.stack) {
      const view = restoreView(entry?.view, data)
      // Screens above a record that no longer exists are dropped with it.
      if (!view) break
      stack.push({ view, scrollY: Number.isFinite(entry.scrollY) ? entry.scrollY : 0 })
    }
    if (!stack.length) return null
    const one = <T extends string>(value: T, all: T[]) => (all.includes(value) ? value : all[0])
    return {
      stack,
      courtTab: one(saved.courtTab, ['live', 'mine', 'joined']),
      diaryFilter: one(saved.diaryFilter, ['all', 'bought', 'skipped']),
      dexTab: one(saved.dexTab, ['space', 'records']),
    }
  } catch {
    return null
  }
}

export function readScreen(data: AppData): Screen | null {
  try {
    const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    // Phones also drop background tabs and load them again on return, which may count as going back.
    const again = entry?.type === 'reload' || entry?.type === 'back_forward' || (document as { wasDiscarded?: boolean }).wasDiscarded
    return again ? parseScreen(sessionStorage.getItem(KEY), data) : null
  } catch {
    return null
  }
}

export function writeScreen(screen: Screen) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(screen))
  } catch {
    // Without storage a reload starts at home.
  }
}
