'use client'

import { useEffect, useRef } from 'react'
import { won } from '@/lib/mul/format'
import type { Decision, Trial } from '@/lib/mul/types'
import { PaperButton, Stamp } from './primitives'

export function DecisionButtons({ onChoose }: { onChoose: (d: Decision) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <PaperButton variant="outline" onClick={() => onChoose('bought')}>
        샀어요
      </PaperButton>
      <PaperButton variant="outline" onClick={() => onChoose('skipped')}>
        안 샀어요
      </PaperButton>
    </div>
  )
}

export function DecisionSheet({
  trial,
  onClose,
  onChoose,
  onWrite,
}: {
  trial: Trial
  onClose: () => void
  onChoose: (d: Decision) => void
  onWrite: () => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const decided = trial.decision

  useEffect(() => {
    panelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const noun = trial.id === 'bag' ? '가방' : '물건'
  const headline =
    decided === 'skipped' ? `${noun}은 매장에, 사연은 일기장에.` : `${noun}은 집으로, 사연은 일기장에.`

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-foreground/45" onClick={onClose}>
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="decision-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] border-t-2 border-dashed border-foreground bg-background px-5 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] outline-none"
      >
        {!decided ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <p className="font-mono text-xs tracking-wider text-accent">사건 제{trial.caseNo}호 · 판결 기록</p>
              <h2 id="decision-title" className="text-2xl font-black">
                어떻게 결정했어요?
              </h2>
              <p className="text-[15px] text-muted-foreground">
                {trial.title} · <span className="tabular-nums">{won(trial.price)}</span>
              </p>
            </div>
            <p className="text-sm leading-relaxed">어느 쪽을 골라도 다이어리에 초안이 한 건 생겨요.</p>
            <DecisionButtons onChoose={onChoose} />
            <PaperButton variant="quiet" onClick={onClose} className="self-center">
              닫기
            </PaperButton>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="py-3">
              <Stamp animate large>
                {decided === 'bought' ? '구매' : '보류'}
              </Stamp>
            </div>
            <h2 id="decision-title" className="text-[22px] font-black text-balance">
              {headline}
            </h2>
            <p className="text-sm text-muted-foreground">다이어리에 초안을 한 건 만들어 두었어요.</p>
            <div className="flex w-full flex-col gap-2">
              <PaperButton block onClick={onWrite}>
                일기 이어 쓰기
              </PaperButton>
              <PaperButton block variant="outline" onClick={onClose}>
                나중에 쓰기
              </PaperButton>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
