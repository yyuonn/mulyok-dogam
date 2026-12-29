'use client'

import { won } from '@/lib/mul/format'
import { EXAMPLE_TOUR, getWorld } from '@/lib/mul/sample-data'
import { artFor, computeStats } from '@/lib/mul/selectors'
import { useMul, type DexTab } from '@/lib/mul/store'
import { cn } from '@/lib/utils'
import { PaperButton } from '../primitives'
import { Plaque, Shelf } from '../shelf'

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
              dexTab === t.id ? 'border-foreground font-black' : 'border-transparent text-muted-foreground',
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
  const { saved } = computeStats(data)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-2xl font-black">{spaceName}</h2>
        <p className="text-sm font-bold text-muted-foreground tabular-nums">전시 중 {saved.length}점</p>
      </div>

      {saved.length === 0 ? (
        <div className="spotlight flex flex-col items-center gap-5 px-2 pt-10 pb-4">
          <div aria-hidden="true" className="h-2.5 w-full bg-foreground/85" />
          <Plaque title={'현재 전시 중인 작품 <선반>'} meta="작자 미상" className="w-[80%] py-2" />
          <PaperButton onClick={() => push({ name: 'diaryEdit' })}>첫 일기 쓰기</PaperButton>
        </div>
      ) : (
        <Shelf
          label={spaceName}
          items={saved.map((d) => ({
            key: d.id,
            art: artFor(d.title, d.category),
            title: d.title,
            meta:
              d.decision === 'bought'
                ? `${won(d.price)} · ${d.rating === null ? '평가 전' : `${d.rating}점`}`
                : `${won(d.price)} · 보류`,
            onOpen: () => push({ name: 'diaryDetail', id: d.id }),
          }))}
        />
      )}

      <PaperButton variant="quiet" onClick={onTour} className="self-center">
        예시 전시 둘러보기
      </PaperButton>
    </div>
  )
}

function RecordsPanel() {
  const { data } = useMul()
  const stats = computeStats(data)
  const notes = stats.saved.filter((d) => d.feeling || d.review)

  return (
    <div className="flex flex-col gap-7">
      <section aria-labelledby="rec-cat" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 id="rec-cat" className="text-xl font-black">
            분야별 구매
          </h2>
          <p className="text-sm">
            총 지출 <span className="text-lg font-black tabular-nums">{won(stats.spend)}</span>
          </p>
        </div>
        <table className="w-full border-t-2 border-foreground text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th scope="col" className="py-2 font-bold">분야</th>
              <th scope="col" className="py-2 text-right font-bold">구매</th>
              <th scope="col" className="py-2 text-right font-bold">지출</th>
              <th scope="col" className="py-2 text-right font-bold">평가 · 평균</th>
            </tr>
          </thead>
          <tbody>
            {stats.byCategory.map((r) => (
              <tr key={r.category} className="border-b border-dashed border-border">
                <th scope="row" className="py-2.5 text-left font-bold">{r.category}</th>
                <td className="py-2.5 text-right tabular-nums">{r.count}건</td>
                <td className="py-2.5 text-right tabular-nums">{won(r.spend)}</td>
                <td className="py-2.5 text-right tabular-nums">
                  {r.ratedCount}건 · {r.avg === null ? '-' : `${r.avg.toFixed(1)}점`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs leading-relaxed text-muted-foreground">
          저장한 구매만 지출에, 평가한 구매만 평균에 들어가요. 초안과 예시는 빠져요.
        </p>
      </section>

      <section aria-labelledby="rec-notes" className="flex flex-col gap-3">
        <h2 id="rec-notes" className="text-xl font-black">
          당시 감정과 후기
        </h2>
        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">아직 남긴 마음이 없어요.</p>
        ) : (
          <ul className="flex flex-col">
            {notes.map((d) => (
              <li key={d.id} className="flex flex-col border-b border-dashed border-border py-2.5">
                <span className="text-xs font-bold text-muted-foreground">
                  {d.title} · {d.decision === 'bought' ? '구매' : '보류'}
                </span>
                <span className="font-hand text-2xl leading-snug">{d.review || d.feeling}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="rec-crit" className="flex flex-col gap-3">
        <h2 id="rec-crit" className="text-xl font-black">
          내 기준
        </h2>
        {data.criteria.length === 0 ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            일기 원본에서 {'‘내 기준으로 남기기’'}를 누르면 여기에 모여요.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.criteria.map((c) => {
              const source = data.diaries.find((d) => d.id === c.sourceDiaryId)
              return (
                <li key={c.id} className="flex flex-col border-l-0 border-t border-border pt-2">
                  <span className="font-hand text-2xl leading-snug">{c.text}</span>
                  <span className="text-xs text-muted-foreground">
                    {c.category} · 출처 {source?.title ?? '삭제된 일기'}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

export function ExampleTourScreen() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-black">예시 전시실</h2>
        <p className="w-fit border border-foreground/50 px-2 py-1 text-xs font-bold text-muted-foreground">
          예시 전시 · 내 통계에 포함되지 않아요
        </p>
      </div>
      <Shelf
        label="예시 전시물"
        items={EXAMPLE_TOUR.map((x) => ({
          key: x.title,
          art: x.art,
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
