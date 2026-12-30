import type { Category } from './types'

export type TabName = 'home' | 'court' | 'diary' | 'dex'
export type CourtTab = 'live' | 'mine' | 'joined'
export type DiaryFilter = 'all' | 'bought' | 'skipped'
export type DexTab = 'space' | 'records'

export type View =
  | { name: 'world' }
  | { name: 'worldHome' }
  | { name: TabName }
  | { name: 'trial'; id: string }
  | { name: 'newTrial' }
  | { name: 'trialEdit'; id: string }
  | { name: 'diaryEdit'; id?: string }
  | { name: 'diaryDetail'; id: string; focusRetro?: boolean }
  | { name: 'category'; category: Category }
  | { name: 'criterionEdit'; id: string }
  | { name: 'museum' }
  | { name: 'criterion'; diaryId: string; question?: string }
  | { name: 'exampleTour' }
  | { name: 'settings' }
  | { name: 'dress' }
  | { name: 'guestbook' }
  | { name: 'account'; result?: 'done' | 'failed' }

export interface StackEntry {
  view: View
  scrollY: number
}
