'use client'

import { useState, type ReactNode } from 'react'
import { evidenceChoices } from '@/lib/ai/prepare'
import { formatDate } from '@/lib/mul/format'
import { useMul } from '@/lib/mul/store'
import type { Evidence } from '@/lib/mul/types'
import { PaperButton } from './primitives'

// Works without AI: the owner picks a line from any saved diary. Used while writing a trial and on its own page.
export function EvidencePicker({
  trialId,
  heading: Heading = 'h2',
  action,
}: {
  trialId?: string
  heading?: 'h2' | 'h3'
  action: (item: Evidence) => ReactNode
}) {
  const { data } = useMul()
  const [open, setOpen] = useState(false)
  const choices = open ? evidenceChoices(data, trialId) : []
  return (
    <div className="space-y-3 break-keep">
      <div>
        <Heading className="text-xl font-black">내 일기를 증거로 내기</Heading>
        <p className="text-sm text-muted-foreground">지난 일기에서 한 문장을 골라 이 고민에 붙여요. 3개까지 낼 수 있어요.</p>
      </div>
      <PaperButton block variant="outline" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? '일기 목록 접기' : '일기에서 증거 고르기'}
      </PaperButton>
      {open && !choices.length && (
        <p className="text-[15px]">
          아직 증거로 낼 문장이 없어요. 이 고민 말고 다른 물건의 일기에 후기나 본문을 쓰면 여기에서 고를 수 있어요.
        </p>
      )}
      {choices.map(({ diary, lines }) => (
        <article key={diary.id} className="space-y-3 rounded-2xl bg-muted px-4 py-3 wrap-anywhere">
          <p className="font-black">
            {diary.title}{' '}
            <span className="text-sm font-normal text-muted-foreground tabular-nums">
              {formatDate(diary.date)} · {diary.decision === 'bought' ? '구매' : '보류'}
            </span>
          </p>
          {lines.map((excerpt) => (
            <div key={excerpt} className="space-y-2">
              <blockquote>“{excerpt}”</blockquote>
              {action({ diaryId: diary.id, title: diary.title, excerpt })}
            </div>
          ))}
        </article>
      ))}
      {choices.length > 0 && (
        <p className="text-xs text-muted-foreground">연락처, 이름, 금액이 들어간 문장은 목록에 나오지 않아요.</p>
      )}
    </div>
  )
}
