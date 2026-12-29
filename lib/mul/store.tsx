'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createInitialData } from './sample-data'
import type { AppData, WorldId } from './types'

const STORAGE_KEY = 'mulyok-dogam:v1'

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
  | { name: 'diaryEdit'; id?: string }
  | { name: 'diaryDetail'; id: string }
  | { name: 'museum' }
  | { name: 'criterion'; diaryId: string }
  | { name: 'exampleTour' }
  | { name: 'settings' }

interface StackEntry {
  view: View
  scrollY: number
}

interface MulContext {
  data: AppData
  ready: boolean
  update: (fn: (d: AppData) => AppData) => void
  stack: StackEntry[]
  view: View
  navKey: number
  push: (view: View) => void
  replace: (view: View) => void
  back: () => void
  goTab: (tab: TabName) => void
  openFrom: (tab: TabName, view: View) => void
  enterWorld: (world: WorldId) => void
  resetAll: () => void
  courtTab: CourtTab
  setCourtTab: (t: CourtTab) => void
  diaryFilter: DiaryFilter
  setDiaryFilter: (f: DiaryFilter) => void
  dexTab: DexTab
  setDexTab: (t: DexTab) => void
}

const Ctx = createContext<MulContext | null>(null)

export function MulProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(createInitialData)
  const [ready, setReady] = useState(false)
  const [stack, setStack] = useState<StackEntry[]>([{ view: { name: 'home' }, scrollY: 0 }])
  const [navKey, setNavKey] = useState(0)
  const [courtTab, setCourtTab] = useState<CourtTab>('live')
  const [diaryFilter, setDiaryFilter] = useState<DiaryFilter>('all')
  const [dexTab, setDexTab] = useState<DexTab>('space')

  useEffect(() => {
    let loaded = createInitialData()
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as AppData
        if (parsed?.version === 1) loaded = { ...loaded, ...parsed }
      }
    } catch {
      // Corrupt or unavailable storage falls back to a fresh first visit.
    }
    setData(loaded)
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Storage may be full or blocked; the session still works in memory.
    }
  }, [data, ready])

  const bump = () => setNavKey((k) => k + 1)

  const push = useCallback((view: View) => {
    const y = window.scrollY
    setStack((s) => [...s.slice(0, -1), { ...s[s.length - 1], scrollY: y }, { view, scrollY: 0 }])
    bump()
  }, [])

  const replace = useCallback((view: View) => {
    setStack((s) => [...s.slice(0, -1), { view, scrollY: 0 }])
    bump()
  }, [])

  const back = useCallback(() => {
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s))
    bump()
  }, [])

  const goTab = useCallback((tab: TabName) => {
    setStack([{ view: { name: tab }, scrollY: 0 }])
    bump()
  }, [])

  const openFrom = useCallback((tab: TabName, view: View) => {
    setStack([
      { view: { name: tab }, scrollY: 0 },
      { view, scrollY: 0 },
    ])
    bump()
  }, [])

  const enterWorld = useCallback((world: WorldId) => {
    setData((d) => ({ ...d, world, visited: true }))
    setStack([{ view: { name: 'home' }, scrollY: 0 }, { view: { name: 'worldHome' }, scrollY: 0 }])
    bump()
  }, [])

  const resetAll = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Nothing to clear.
    }
    setData(createInitialData())
    setCourtTab('live')
    setDiaryFilter('all')
    setDexTab('space')
    setStack([{ view: { name: 'home' }, scrollY: 0 }])
    bump()
  }, [])

  const value = useMemo<MulContext>(
    () => ({
      data,
      ready,
      update: setData,
      stack,
      view: stack[stack.length - 1].view,
      navKey,
      push,
      replace,
      back,
      goTab,
      openFrom,
      enterWorld,
      resetAll,
      courtTab,
      setCourtTab,
      diaryFilter,
      setDiaryFilter,
      dexTab,
      setDexTab,
    }),
    [data, ready, stack, navKey, push, replace, back, goTab, openFrom, enterWorld, resetAll, courtTab, diaryFilter, dexTab],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useMul() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useMul must be used inside MulProvider')
  return ctx
}
