'use client'

import { Clerk } from '../characters'

import { itemFor } from '@/lib/mul/items'
import { won } from '@/lib/mul/format'
import { EXAMPLE_TOUR, getWorld } from '@/lib/mul/sample-data'
import { lookFor } from '@/lib/mul/outfit'
import { savedDiaries } from '@/lib/mul/selectors'
import { useMul, type DexTab } from '@/lib/mul/store'
import { cn } from '@/lib/utils'
import { PaperButton } from '../primitives'
import { RecordsPanel } from './records'
import { DiaryShelf, Plaque, Shelf } from '../shelf'

export function DexScreen() {
  const { data, dexTab, setDexTab, push } = useMul()
  const world = getWorld(data.world)
  const tabs: { id: DexTab; label: string }[] = [
    { id: 'space', label: '내 공간' },
    { id: 'records', label: '소비 기록' },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="소비 도감" className="grid grid-cols-2 border-b border-border">
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`dex-tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={dexTab === t.id}
            aria-controls="dex-panel"
            onClick={() => setDexTab(t.id)}
            className={cn(
              '-mb-px min-h-12 border-b-2 text-base focus-visible:outline-2 focus-visible:outline-ring',
              dexTab === t.id ? 'border-primary font-black text-primary' : 'border-transparent text-muted-foreground',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="dex-panel" role="tabpanel" aria-labelledby={`dex-tab-${dexTab}`}>
        {dexTab === 'space' ? (
          <SpacePanel spaceName={world.space} onTour={() => push({ name: 'exampleTour' })} />
        ) : (
          <RecordsPanel />
        )}
      </div>
    </div>
  )
}

function SpacePanel({ spaceName, onTour }: { spaceName: string; onTour: () => void }) {
  const { data, push } = useMul()
  const saved = savedDiaries(data)
  const rounds = lookFor(data.outfit, saved.length).eyes === 'round'

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-2xl font-black">{spaceName}</h2>
        <p className="text-sm font-bold text-muted-foreground tabular-nums">전시 중 {saved.length}점</p>
      </div>

      {saved.length === 0 ? (
        <div className="spotlight flex flex-col items-center gap-5 px-2 pt-10 pb-4">
          <div aria-hidden="true" className="h-2.5 w-full bg-primary shadow-[0_5px_0_0_var(--border)]" />
          <Plaque title={'현재 전시 중인 작품 <선반>'} meta="작자 미상" className="w-[80%] py-2" />
          <PaperButton onClick={() => push({ name: 'diaryEdit' })}>첫 일기 쓰기</PaperButton>
        </div>
      ) : (
        <>
          <div className="world-print flex items-center gap-3 rounded-2xl bg-muted p-3">
            <Clerk className="w-20" />
            <div>
              <p className="text-xs font-bold text-muted-foreground">
                {rounds ? '안경 쓴 지갑 서기' : '지갑 서기'}
              </p>
              <p className="mt-1 font-hand text-xl leading-tight break-keep">
                {rounds
                  ? '안경을 꺼냈어요. 작은 글씨도 잘 보여요.'
                  : saved.length >= 3
                    ? '오늘 차림 어때요? 판결은 그대로예요.'
                  : saved.length === 1
                    ? '첫 전시네요. 그날 이야기도 펼쳐 볼까요?'
                    : '한 편 더 모이면 안경을 꺼내야겠어요.'}
              </p>
              <PaperButton variant="quiet" className="text-sm" onClick={() => push({ name: 'dress' })}>서기 꾸미기</PaperButton>
            </div>
          </div>
          <DiaryShelf diaries={saved} label={spaceName} />
        </>
      )}

      <PaperButton variant="quiet" onClick={onTour} className="self-center">
        예시 전시 둘러보기
      </PaperButton>
    </div>
  )
}

export function ExampleTourScreen() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-black">예시 전시실</h2>
        <p className="w-fit rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-primary">
          예시 전시 · 내 통계에 포함되지 않아요
        </p>
      </div>
      <Shelf
        label="예시 전시물"
        items={EXAMPLE_TOUR.map((x) => ({
          key: x.title,
          art: itemFor(x.title, x.category),
          title: x.title,
          meta: `${won(x.price)} · ${x.rating}점`,
        }))}
      />
      <ul className="flex flex-col">
        {EXAMPLE_TOUR.map((x) => (
          <li key={x.title} className="flex flex-col border-b border-dashed border-border py-3">
            <span className="text-xs font-bold text-muted-foreground">
              {x.title} · {x.category} · {x.rating}점
            </span>
            <span className="font-hand text-2xl leading-snug">{x.note}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
