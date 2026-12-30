'use client'

import { StickerImage } from '../characters'

import { formatDate, won } from '@/lib/mul/format'
import { savedDiaries } from '@/lib/mul/selectors'
import { useMul, type DiaryFilter } from '@/lib/mul/store'
import type { Diary } from '@/lib/mul/types'
import { cn } from '@/lib/utils'
import { ChoiceGroup, PaperButton, Stamp } from '../primitives'

export function DiaryPaper({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('relative rounded-2xl border border-border bg-card', className)}>
      <span aria-hidden="true" className="binder-holes absolute inset-y-0 left-0 rounded-l-2xl w-5 border-r border-border/70" />
      <div className="pl-7 pr-3 py-5">{children}</div>
    </div>
  )
}

export function diarySummary(d: Diary) {
  if (d.decision === 'bought') return d.rating === null ? '평가 전' : `만족 ${d.rating}/5`
  return d.feeling || '마음 미기록'
}

export function DiaryScreen() {
  const { data, diaryFilter, setDiaryFilter, push } = useMul()
  const drafts = data.diaries.filter((d) => d.draft && (diaryFilter === 'all' || d.decision === diaryFilter))
  const saved = savedDiaries(data).filter((d) => diaryFilter === 'all' || d.decision === diaryFilter)

  return (
    <div className="flex flex-col gap-5 [overflow-wrap:anywhere]">
      <DiaryPaper>
        <div className="flex flex-col gap-5">
          <ChoiceGroup<DiaryFilter>
            legend="일기 보기"
            hideLegend
            name="diary-filter"
            value={diaryFilter}
            onChange={setDiaryFilter}
            options={[
              { value: 'all', label: '전체' },
              { value: 'bought', label: '샀어요' },
              { value: 'skipped', label: '안 샀어요' },
            ]}
          />

          {drafts.length > 0 && (
            <section aria-labelledby="drafts-h" className="flex flex-col gap-2">
              <h2 id="drafts-h" className="text-sm font-bold text-primary">
                미완성 초안 {drafts.length}
              </h2>
              <ul className="flex flex-col gap-2">
                {drafts.map((d) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => push({ name: 'diaryEdit', id: d.id })}
                      className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-dashed border-primary px-3 py-2 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <span className="flex flex-col">
                        <span className="font-bold">{d.title}</span>
                        <span className="text-sm text-muted-foreground">
                          {d.decision === 'bought' ? '샀어요' : '안 샀어요'} · {won(d.price)}
                        </span>
                      </span>
                      <span className="text-sm font-bold text-primary">이어 쓰기</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="recent-h" className="flex flex-col">
            <h2 id="recent-h" className="text-xl font-black">
              최근 일기
            </h2>
            {saved.length === 0 ? (
              <p className="ruled py-2 text-[15px] leading-8 text-muted-foreground">
                아직 이 페이지는 비어 있어요. 산 것도, 안 산 것도 한 줄이면 충분해요.
              </p>
            ) : (
              <ul className="mt-1 flex flex-col divide-y divide-border">
                {saved.map((d) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => push({ name: 'diaryDetail', id: d.id })}
                      className="flex min-h-16 w-full items-center gap-3 py-2 text-left hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-xs text-muted-foreground tabular-nums">{formatDate(d.date)}</span>
                        <span className="text-[17px] font-bold">{d.title}</span>
                        <span className="text-sm text-muted-foreground">
                          <span className="tabular-nums">{won(d.price)}</span> · {diarySummary(d)}
                        </span>
                      </span>
                      {d.sticker && <StickerImage mood={d.sticker} face={d.stickerFace} className="mr-1 w-9 shrink-0" />}
                      <Stamp>{d.decision === 'bought' ? '구매' : '보류'}</Stamp>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </DiaryPaper>

      <div className="flex flex-col gap-2">
        <PaperButton block onClick={() => push({ name: 'diaryEdit' })}>
          + 새 일기
        </PaperButton>
        <PaperButton block variant="outline" onClick={() => push({ name: 'museum' })}>
          사지 않은 것들의 박물관
        </PaperButton>
      </div>
    </div>
  )
}
