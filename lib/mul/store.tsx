'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createInitialData } from './sample-data'
import type { AppData, WorldId } from './types'
import type { Mode } from '../ai/contracts'
import type { Provider } from '../auth/server'
import { dropDrafts } from './drafts'
import { readScreen, writeScreen } from './screen'
import { openStorage } from './storage'
import type { CourtTab, DexTab, DiaryFilter, StackEntry, TabName, View } from './view'

export type { CourtTab, DexTab, DiaryFilter, StackEntry, TabName, View } from './view'

interface MulContext {
  mode: Mode
  // Whether the shared database is available on this deployment.
  shared: boolean
  // The logins configured on this deployment.
  login: Provider[]
  isCurrent: () => boolean
  data: AppData
  ready: boolean
  update: (fn: (d: AppData) => AppData, failureMessage?: string) => boolean
  readFailed: boolean
  storageError: string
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

export function MulProvider({
  children,
  mode,
  shared,
  login,
}: {
  children: ReactNode
  mode: Mode
  shared: boolean
  login: Provider[]
}) {
  const [data, setData] = useState<AppData>(createInitialData)
  const [ready, setReady] = useState(false)
  const [stack, setStack] = useState<StackEntry[]>([{ view: { name: 'home' }, scrollY: 0 }])
  const [navKey, setNavKey] = useState(0)
  const [courtTab, setCourtTab] = useState<CourtTab>('live')
  const [diaryFilter, setDiaryFilter] = useState<DiaryFilter>('all')
  const [dexTab, setDexTab] = useState<DexTab>('space')

  const storage = useRef<ReturnType<typeof openStorage> | null>(null)
  const [readFailed, setReadFailed] = useState(false)
  const [storageError, setStorageError] = useState('')

  useEffect(() => {
    try {
      const session = openStorage(window.localStorage)
      setReadFailed(false)
      storage.current = session
      setData(session.data)
      // Coming back from Google or Kakao.
      const result = new URLSearchParams(window.location.search).get('login')
      if (result === 'done' || result === 'failed') {
        window.history.replaceState(null, '', window.location.pathname)
        setStack([
          { view: { name: 'home' }, scrollY: 0 },
          { view: { name: 'account', result }, scrollY: 0 },
        ])
      } else {
        const screen = readScreen(session.data)
        if (screen) {
          setStack(screen.stack)
          setCourtTab(screen.courtTab)
          setDiaryFilter(screen.diaryFilter)
          setDexTab(screen.dexTab)
          // Restores the scroll position once the screen is drawn.
          setNavKey((k) => k + 1)
        }
      }
      setStorageError('')
    } catch {
      setReadFailed(true)
      storage.current = null
      // This screen offers the retry button.
      setStack([{ view: { name: 'world' }, scrollY: 0 }])
      setStorageError('기존 기록을 읽지 못해 저장을 중단했어요. 브라우저 저장 설정을 확인하고 새로고침해 주세요.')
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready || readFailed) return
    const save = (top?: number) =>
      writeScreen({
        stack: top === undefined ? stack : [...stack.slice(0, -1), { ...stack[stack.length - 1], scrollY: top }],
        courtTab,
        diaryFilter,
        dexTab,
      })
    save()
    const leave = () => save(window.scrollY)
    const hide = () => document.visibilityState === 'hidden' && leave()
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [ready, readFailed, stack, courtTab, diaryFilter, dexTab])

  const isCurrent = useCallback(() => storage.current?.isCurrent() ?? false, [])

  const update = useCallback((fn: (d: AppData) => AppData, failureMessage?: string) => {
    if (!storage.current) return false
    try {
      const next = storage.current.save(fn)
      setData(next)
      dropDrafts(window.localStorage, next)
      setStorageError('')
      return true
    } catch {
      setStorageError(failureMessage ?? '저장하지 못했어요. 지금 기록은 이 화면을 닫으면 사라질 수 있어요. 저장 공간과 다른 탭의 변경을 확인해 주세요.')
      return false
    }
  }, [])

  const bump = () => {
    setStorageError('')
    setNavKey((k) => k + 1)
  }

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
    if (!update(d => ({ ...d, world, visited: true }))) return
    if (stack[stack.length - 1].view.name === 'world') replace({ name: 'worldHome' })
    else back()
  }, [update, stack, replace, back])

  const resetAll = useCallback(() => {
    if (!storage.current) return
    try {
      setData(storage.current.reset())
      dropDrafts(window.localStorage)
      setStorageError('')
    } catch {
      setStorageError('기록을 지우지 못했어요. 브라우저 설정과 다른 탭의 변경을 확인해 주세요.')
      return
    }
    setCourtTab('live')
    setDiaryFilter('all')
    setDexTab('space')
    setStack([{ view: { name: 'home' }, scrollY: 0 }])
    bump()
  }, [])

  const value = useMemo<MulContext>(
    () => ({
      mode,
      shared,
      login,
      isCurrent,
      data,
      ready,
      update,
      readFailed,
      storageError,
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
    [mode, shared, login, isCurrent, data, ready, update, readFailed, storageError, stack, navKey, push, replace, back, goTab, openFrom, enterWorld, resetAll, courtTab, diaryFilter, dexTab],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useMul() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useMul must be used inside MulProvider')
  return ctx
}
