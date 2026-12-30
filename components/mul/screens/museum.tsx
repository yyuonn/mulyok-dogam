'use client'

import { won } from '@/lib/mul/format'
import { computeStats } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import { ItemArt } from '../item-art'
import { PaperButton, PageTitle } from '../primitives'
import { DiaryShelf } from '../shelf'

export function MuseumScreen() {
  const { data, push } = useMul()
  const { skipped, skippedTotal } = computeStats(data)

  return (
    <div className="flex flex-col gap-6">
      <PageTitle sub="사지 않기로 한 물건들이 조용히 전시되는 곳이에요.">사지 않은 것들의 박물관</PageTitle>

      <section
        aria-labelledby="piggy-h"
        className="flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-muted px-4 py-4"
      >
        <ItemArt kind="piggy" className="w-24" />
        <div className="flex flex-col gap-0.5">
          <h3 id="piggy-h" className="text-sm font-bold">
            구매를 보류한 금액
          </h3>
          <p className="text-[24px] [overflow-wrap:anywhere] leading-tight font-black tabular-nums">
            {won(skippedTotal)}
          </p>
          <p className="text-xs text-muted-foreground">실제로 저축한 돈과 달라요</p>
        </div>
      </section>

      {skipped.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-4 py-10 text-center">
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            아직 전시된 보류품이 없어요. 안 산 물건도 일기로 남기면 여기에 놓여요.
          </p>
          <PaperButton variant="outline" onClick={() => push({ name: 'diaryEdit' })}>
            첫 일기 쓰기
          </PaperButton>
        </div>
      ) : (
        <DiaryShelf diaries={skipped} label="보류 전시물" museum />
      )}
    </div>
  )
}
