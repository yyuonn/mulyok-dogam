'use client'

import { useState, type ReactNode } from 'react'
import { evidenceChoices } from '@/lib/ai/prepare'
import { EVIDENCE_LIMIT } from '@/lib/court/rules'
import { formatDate } from '@/lib/mul/format'
import { useMul } from '@/lib/mul/store'
import type { Evidence } from '@/lib/mul/types'
import { PaperButton } from './primitives'

const same = (a: Evidence, b: Evidence) => a.diaryId === b.diaryId && a.excerpt === b.excerpt

// Works without AI: the owner checks any number of lines from saved diaries. Used while writing a trial and on its own page.
export function EvidencePicker({
  trialId,
  heading: Heading = 'h2',
  picked,
  onChange,
  startOpen = false,
  children,
}: {
  trialId?: string
  heading?: 'h2' | 'h3'
  picked: Evidence[]
  onChange: (items: Evidence[]) => void
  startOpen?: boolean
  children?: ReactNode
}) {
  const { data } = useMul()
  const [open, setOpen] = useState(startOpen)
  const choices = open ? evidenceChoices(data, trialId) : []
  const full = picked.length >= EVIDENCE_LIMIT
  return (
    <div className="space-y-3 break-keep">
      <div>
        <Heading className="text-xl font-black">내 일기를 증거로 내기</Heading>
        <p className="text-sm text-muted-foreground">
          지난 일기에서 문장을 골라 이 고민에 붙여요. 여러 문장을 한 번에 고를 수 있어요.
        </p>
      </div>
      <PaperButton block variant="outline" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? '일기 목록 접기' : '일기에서 증거 고르기'}
      </PaperButton>
      {open && !choices.length && (
        <p className="text-[15px]">
          아직 증거로 낼 문장이 없어요. 이 고민 말고 다른 물건의 일기에 후기나 본문을 쓰면 여기에서 고를 수 있어요.
        </p>
      )}
      {choices.map(({ diary, lines }) => {
        // A line picked in an older, shorter form is still listed so that it can be unchecked.
        const older = picked.filter((e) => e.diaryId === diary.id && !lines.includes(e.excerpt)).map((e) => e.excerpt)
        return (
          <fieldset key={diary.id} className="rounded-2xl bg-muted px-4 py-3 wrap-anywhere">
            <legend className="float-left mb-1 w-full font-black">
              {diary.title}{' '}
              <span className="text-sm font-normal text-muted-foreground tabular-nums">
                {formatDate(diary.date)} · {diary.decision === 'bought' ? '구매' : '보류'}
              </span>
            </legend>
            <div className="clear-both divide-y divide-dashed divide-border">
              {[...older, ...lines].map((excerpt) => {
                const item = { diaryId: diary.id, title: diary.title, excerpt }
                const on = picked.some((e) => same(e, item))
                return (
                  <label key={excerpt} className="flex min-h-12 cursor-pointer items-start gap-3 py-3 has-disabled:opacity-45">
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!on && full}
                      onChange={() => onChange(on ? picked.filter((e) => !same(e, item)) : [...picked, item])}
                      className="mt-0.5 size-5 shrink-0 accent-primary"
                    />
                    <span>{excerpt}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )
      })}
      {choices.length > 0 && (
        <p className="text-xs text-muted-foreground">
          모두 합쳐 {EVIDENCE_LIMIT}개까지 고를 수 있어요. 연락처, 이름, 금액이 들어간 문장은 목록에 나오지 않아요.
        </p>
      )}
      {children}
    </div>
  )
}
