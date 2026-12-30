'use client'

import type { Mode } from '@/lib/ai/contracts'
import { BookHeart, ChevronLeft, Gavel, House, LibraryBig, Settings } from 'lucide-react'
import { useLayoutEffect, type CSSProperties } from 'react'
import { getWorld } from '@/lib/mul/sample-data'
import { MulProvider, useMul, type TabName, type View } from '@/lib/mul/store'
import { cn } from '@/lib/utils'
import { ExampleTag } from './primitives'
import { SharedSync } from './shared-court'
import { MainHome } from './screens/main-home'
import { HomeScreen } from './screens/home'
import { CourtScreen } from './screens/court'
import { CriterionEditor } from './screens/criterion-editor'
import { CategoryScreen } from './screens/records'
import { DexScreen, ExampleTourScreen } from './screens/dex'
import { DressScreen } from './screens/dress'
import type { Provider } from '@/lib/auth/server'
import { AccountScreen } from './screens/account'
import { GuestbookScreen } from './screens/guestbook'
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
  trialEdit: '재판 수정',
  diaryEdit: '일기 쓰기',
  diaryDetail: '일기 원본',
  museum: '보류 박물관',
  criterion: '내 기준 만들기',
  criterionEdit: '내 기준 수정',
  category: '분야별 구매',
  exampleTour: '예시 둘러보기',
  settings: '설정',
  dress: '서기 꾸미기',
  guestbook: '방명록',
  account: '로그인',
}

const TABS: { id: TabName; label: string }[] = [
  { id: 'home', label: '홈' },
  { id: 'court', label: '재판소' },
  { id: 'diary', label: '다이어리' },
  { id: 'dex', label: '도감' },
]

const tabIcons = { home: House, court: Gavel, diary: BookHeart, dex: LibraryBig }

function renderView(view: View) {
  switch (view.name) {
    case 'home':
      return <MainHome />
    case 'worldHome':
      return <HomeScreen />
    case 'world':
      return <WorldSelectScreen />
    case 'court':
      return <CourtScreen />
    case 'diary':
      return <DiaryScreen />
    case 'dex':
      return <DexScreen />
    case 'trial':
      return <TrialDetail id={view.id} />
    case 'trialEdit':
      return <NewTrialScreen key={view.id} editId={view.id} />
    case 'newTrial':
      return <NewTrialScreen />
    case 'diaryEdit':
      return <DiaryEditor key={view.id ?? 'new'} id={view.id} />
    case 'diaryDetail':
      return <DiaryDetail key={view.id} id={view.id} />
    case 'museum':
      return <MuseumScreen />
    case 'criterion':
      return <CriterionEditor diaryId={view.diaryId} question={view.question} />
    case 'category':
      return <CategoryScreen category={view.category} />
    case 'criterionEdit':
      return <CriterionEditor criterionId={view.id} />
    case 'exampleTour':
      return <ExampleTourScreen />
    case 'dress':
      return <DressScreen />
    case 'guestbook':
      return <GuestbookScreen />
    case 'account':
      return <AccountScreen result={view.result} />
    case 'settings':
      return <SettingsScreen />
  }
}

function Shell() {
  const { ready, readFailed, storageError, view, stack, navKey, data, back, push, goTab } = useMul()
  const world = getWorld(data.world)
  const root = stack[0].view.name
  const isWorld = view.name === 'world'
  const themed = !isWorld && view.name !== 'home'

  useLayoutEffect(() => {
    if (view.name === 'diaryDetail' && view.focusRetro && !stack.at(-1)?.scrollY) {
      const input = document.getElementById('retro-input')
      input?.focus({ preventScroll: true })
      input?.scrollIntoView({ block: 'center' })
    } else {
      document.getElementById('screen-title')?.focus({ preventScroll: true })
      window.scrollTo(0, stack[stack.length - 1].scrollY)
    }
    // Restores the saved list position only when navigation happens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navKey])

  const paperStyle = { '--background': world.paper } as CSSProperties

  if (!ready) return <div className="min-h-dvh bg-background" aria-busy="true" />

  return (
    <div className="min-h-dvh bg-background text-foreground" style={themed ? paperStyle : undefined} data-world={themed ? world.id : undefined}>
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
                className="flex h-11 w-12 items-center justify-center font-mono text-xs text-muted-foreground"
                style={{ letterSpacing: 0 }}
              >
                {!themed ? '[o_o]' : world.symbol}
              </span>
            )}
            <h1 id="screen-title" tabIndex={-1} className="flex flex-1 items-center gap-2 truncate text-lg font-black outline-none">
              {view.name === 'worldHome' ? world.name : TITLES[view.name]}
              {view.name === 'court' && (
                <ExampleTag>체험판</ExampleTag>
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
          {storageError && (
            <p role="alert" className="border-t border-accent bg-background px-4 py-2 text-sm font-bold text-accent">
              {storageError}
            </p>
          )}
        </header>

        <main className="flex-1 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] min-[380px]:px-5">
          {renderView(view)}
        </main>

        {!readFailed && <nav
          aria-label="주요 메뉴"
          className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[430px] border-t border-border bg-background pb-[env(safe-area-inset-bottom)]"
        >
          <ul className="grid h-16 grid-cols-4">
            {TABS.map((t) => {
              const active = root === t.id
              const Icon = tabIcons[t.id]
              return (
                <li key={t.id} className="flex">
                  <button
                    type="button"
                    onClick={() => goTab(t.id)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex flex-1 flex-col items-center justify-center gap-1 text-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                      active
                        ? 'font-black text-primary'
                        : 'text-muted-foreground',
                    )}
                  >
                    <Icon aria-hidden="true" size={21} strokeWidth={active ? 2.8 : 1.8} />
                    {t.label}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>}
      </div>
    </div>
  )
}

export function MulApp({ mode, shared, login }: { mode: Mode; shared: boolean; login: Provider[] }) {
  return (
    <MulProvider mode={mode} shared={shared} login={login}>
      <SharedSync />
      <Shell />
    </MulProvider>
  )
}
