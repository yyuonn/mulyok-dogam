'use client'

import { formatDate, won } from '@/lib/mul/format'
import { artFor, computeStats } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import { AsciiArt, PaperButton, PageTitle } from '../primitives'
import { Shelf } from '../shelf'

export function MuseumScreen() {
  const { data, push } = useMul()
  const { skipped, skippedTotal } = computeStats(data)

  return (
    <div className="flex flex-col gap-6">
      <PageTitle sub="사지 않기로 한 물건들이 조용히 전시되는 곳이에요.">사지 않은 것들의 박물관</PageTitle>

      <section
        aria-labelledby="piggy-h"
        className="flex items-center gap-4 border-y-2 border-foreground py-4"
      >
        <AsciiArt art="piggy" size="xs" className="shrink-0" />
        <div className="flex flex-col gap-0.5">
          <h3 id="piggy-h" className="text-sm font-bold">
            구매를 보류한 금액
          </h3>
          <p className="text-[26px] leading-tight font-black tabular-nums">{won(skippedTotal)}</p>
          <p className="text-xs text-muted-foreground">실제로 저축한 돈과 달라요</p>
        </div>
      </section>

      {skipped.length === 0 ? (
        <div className="flex flex-col items-center gap-3 border border-dashed border-border px-4 py-10 text-center">
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            아직 전시된 보류품이 없어요. 안 산 물건도 일기로 남기면 여기에 놓여요.
          </p>
          <PaperButton variant="outline" onClick={() => push({ name: 'diaryEdit' })}>
            첫 일기 쓰기
          </PaperButton>
        </div>
      ) : (
        <Shelf
          label="보류 전시물"
          items={skipped.map((d) => ({
            key: d.id,
            art: artFor(d.title, d.category),
            title: d.title,
            meta: `${won(d.price)} · ${formatDate(d.date)}`,
            onOpen: () => push({ name: 'diaryDetail', id: d.id }),
          }))}
        />
      )}
    </div>
  )
}
