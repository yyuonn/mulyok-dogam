'use client'

import { useLayoutEffect, useRef } from 'react'
import { Clerk } from './characters'
import { won } from '@/lib/mul/format'
import type { Decision, Trial } from '@/lib/mul/types'
import { PaperButton, Stamp } from './primitives'
import { useMul } from '@/lib/mul/store'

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
  const panelRef = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const { storageError, data } = useMul()
  const decided = trial.decision

  useLayoutEffect(() => {
    const dialog = panelRef.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  useLayoutEffect(() => {
    titleRef.current?.focus({ preventScroll: true })
  }, [decided])

  const noun = trial.id === 'bag' ? '가방' : '물건'
  const headline =
    decided === 'skipped' ? `${noun}은 매장에, 사연은 일기장에.` : `${noun}은 집으로, 사연은 일기장에.`

  return (
    <dialog
      ref={panelRef}
      aria-labelledby="decision-title"
      aria-describedby={decided ? 'decision-result' : 'decision-item'}
      onCancel={onClose}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')
        const first = buttons[0]
        const last = buttons[buttons.length - 1]
        if (event.shiftKey && (event.target === first || event.target === titleRef.current)) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && event.target === last) {
          event.preventDefault()
          first.focus()
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[95dvh] w-full max-w-[430px] overflow-y-auto rounded-t-2xl bg-background p-0 text-foreground backdrop:bg-black/40"
    >
      <div className="px-5 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {storageError && <p role="alert" className="mb-3 text-sm font-bold text-accent">{storageError}</p>}
        {!decided ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <p className="font-mono text-xs tracking-wider text-accent">사건 제{trial.caseNo}호 · 판결 기록</p>
              <h2 id="decision-title" ref={titleRef} tabIndex={-1} className="text-2xl font-black outline-none">
                어떻게 결정했어요?
              </h2>
              <p id="decision-item" className="text-[15px] text-muted-foreground">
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
            <div className="flex items-center gap-4 py-2">
              <Clerk className="w-20" />
              <Stamp animate large>
                {decided === 'bought' ? '구매' : '보류'}
              </Stamp>
            </div>
            <h2 id="decision-title" ref={titleRef} tabIndex={-1} className="text-[22px] font-black text-balance outline-none">
              <span className="sr-only">{decided === 'bought' ? '구매' : '보류'} 결정. </span>
              {headline}
            </h2>
            <p id="decision-result" className="text-sm text-muted-foreground">다이어리에 초안을 한 건 만들어 두었어요.</p>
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
    </dialog>
  )
}
