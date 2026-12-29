'use client'

import { ChevronLeft, Settings } from 'lucide-react'
import { useLayoutEffect, type CSSProperties } from 'react'
import { getWorld } from '@/lib/mul/sample-data'
import { MulProvider, useMul, type TabName, type View } from '@/lib/mul/store'
import { cn } from '@/lib/utils'
import { MainHome } from './screens/main-home'
import { HomeScreen } from './screens/home'
import { CourtScreen } from './screens/court'
import { CriterionEditor } from './screens/criterion-editor'
import { DexScreen, ExampleTourScreen } from './screens/dex'
import { DiaryDetail } from './screens/diary-detail'
import { DiaryEditor } from './screens/diary-editor'
import { DiaryScreen } from './screens/diary-list'
import { MuseumScreen } from './screens/museum'
import { NewTrialScreen } from './screens/new-trial'
import { TrialDetail } from './screens/trial-detail'
import { SettingsScreen, WorldSelectScreen } from './screens/world-settings'

const TITLES: Record<View['name'], string> = {
  world: '세계 선택',
  home: '물욕도감',
  worldHome: '내 세계',
  court: '소비 재판소',
  diary: '소비 다이어리',
  dex: '소비 도감',
  trial: '사건 기록',
  newTrial: '내 고민 올리기',
  diaryEdit: '일기 쓰기',
  diaryDetail: '일기 원본',
  museum: '보류 박물관',
  criterion: '내 기준 만들기',
  exampleTour: '예시 둘러보기',
  settings: '설정',
}

const TABS: { id: TabName; label: string }[] = [
  { id: 'home', label: '홈' },
  { id: 'court', label: '재판소' },
  { id: 'diary', label: '다이어리' },
  { id: 'dex', label: '도감' },
]

function renderView(view: View) {
  switch (view.name) {
    case 'world':
      return <WorldSelectScreen />
    case 'home':
      return <MainHome />
    case 'worldHome':
      return <HomeScreen />
    case 'court':
      return <CourtScreen />
    case 'diary':
      return <DiaryScreen />
    case 'dex':
      return <DexScreen />
    case 'trial':
      return <TrialDetail id={view.id} />
    case 'newTrial':
      return <NewTrialScreen />
    case 'diaryEdit':
      return <DiaryEditor key={view.id ?? 'new'} id={view.id} />
    case 'diaryDetail':
      return <DiaryDetail key={view.id} id={view.id} />
    case 'museum':
      return <MuseumScreen />
    case 'criterion':
      return <CriterionEditor diaryId={view.diaryId} />
    case 'exampleTour':
      return <ExampleTourScreen />
    case 'settings':
      return <SettingsScreen />
  }
}

function Shell() {
  const { ready, view, stack, navKey, data, back, push, goTab } = useMul()
  const world = getWorld(data.world)
  const root = stack[0].view.name
  const isWorld = view.name === 'world'
  const isHome = view.name === 'home'
  const themed = data.visited && !isHome && !isWorld

  useLayoutEffect(() => {
    window.scrollTo(0, stack[stack.length - 1].scrollY)
    // Restores the saved list position only when navigation happens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navKey])

  const paperStyle = { '--background': world.paper } as CSSProperties

  if (!ready) return <div className="min-h-dvh bg-background" aria-busy="true" />

  return (
    <div className="min-h-dvh bg-background text-foreground transition-colors" style={themed ? paperStyle : undefined} data-world={themed ? world.id : undefined}>
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col border-x border-border/50">
        <header className="sticky top-0 z-30 border-b border-border bg-background pt-[env(safe-area-inset-top)]">
          <div className="flex h-14 items-center gap-1 px-2">
            {stack.length > 1 ? (
              <button
                type="button"
                onClick={back}
                aria-label="뒤로"
                className="flex size-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ChevronLeft className="size-6" aria-hidden="true" />
              </button>
            ) : (
              <span
                aria-hidden="true"
                className="flex h-11 w-12 items-center justify-center font-mono text-[11px] text-accent"
                style={{ letterSpacing: 0 }}
              >
                {isHome ? '[o_o]' : world.symbol}
              </span>
            )}
            <h1 className="flex flex-1 items-center gap-2 truncate text-lg font-black">
              {view.name === 'worldHome' ? world.name : TITLES[view.name]}
              {view.name === 'court' && (
                <span className="border border-accent px-1.5 py-px text-[11px] font-bold text-accent">체험판</span>
              )}
            </h1>
            {!isWorld && view.name !== 'settings' && (
              <button
                type="button"
                onClick={() => push({ name: 'settings' })}
                aria-label="설정"
                className="flex size-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Settings className="size-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] min-[380px]:px-5">
          {renderView(view)}
        </main>

        <nav
          aria-label="주요 메뉴"
          className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[430px] border-t border-border bg-background pb-[env(safe-area-inset-bottom)]"
        >
          <ul className="grid h-16 grid-cols-4">
            {TABS.map((t) => {
              const active = t.id === 'home' ? isHome : root === t.id
              return (
                <li key={t.id} className="flex">
                  <button
                    type="button"
                    onClick={() => goTab(t.id)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex flex-1 items-center justify-center text-[15px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                      active
                        ? 'font-black text-foreground underline decoration-primary decoration-2 underline-offset-8'
                        : 'text-muted-foreground',
                    )}
                  >
                    {t.label}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </div>
  )
}

export function MulApp() {
  return (
    <MulProvider>
      <Shell />
    </MulProvider>
  )
}
