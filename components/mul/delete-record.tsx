'use client'

import { useId, useRef, useState } from 'react'
import { unpublish } from '@/lib/court/client'
import { deleteCriterion, deleteDiary, deleteTrial, linkShared } from '@/lib/mul/actions'
import { useMul } from '@/lib/mul/store'
import { PaperButton } from './primitives'

export function DeleteRecord({ kind, id }: { kind: '재판' | '일기' | '초안' | '기준'; id: string }) {
  const { data, update, back, storageError } = useMul()
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const [failed, setFailed] = useState(false)
  const [problem, setProblem] = useState('')
  const [sending, setSending] = useState(false)
  const criterion = kind === '기준' ? data.criteria.find((c) => c.id === id) : undefined
  const isTrial = kind === '재판'
  const trial = isTrial ? data.trials.find((t) => t.id === id) : undefined
  const diary = data.diaries.find((d) => (isTrial ? d.trialId === id : d.id === id))
  const criteriaCount = data.criteria.filter((c) => c.sourceDiaryId === id).length

  async function confirm() {
    if (sending) return
    setProblem('')
    if (trial?.sharedId) {
      // The public copy goes first, so a trial is never left public without its owner knowing.
      setSending(true)
      const result = await unpublish(trial.sharedId)
      setSending(false)
      if (result === 'failed') {
        setProblem('공개한 고민을 지우지 못해 재판을 남겨 뒀어요. 잠시 뒤에 다시 눌러 주세요.')
        return
      }
      if (result === 'denied') {
        update((d) => linkShared(d, id, null))
        setProblem('이 브라우저에서 올린 고민인지 확인하지 못했어요. 한 번 더 누르면 내 기록에서만 지워요.')
        return
      }
    }
    if (
      !update(
        (d) => (kind === '기준' ? deleteCriterion(d, id) : isTrial ? deleteTrial(d, id) : deleteDiary(d, id)),
        '삭제하지 못했어요. 저장 공간과 다른 탭의 변경을 확인한 뒤 다시 시도해 주세요.',
      )
    ) {
      setFailed(true)
      return
    }
    dialog.current?.close()
    if (kind !== '기준') back()
  }

  return (
    <>
      <PaperButton
        variant="quiet"
        className="text-accent"
        onClick={() => {
          setFailed(false)
          setProblem('')
          dialog.current?.showModal()
        }}
      >
        {kind} 삭제
      </PaperButton>
      <dialog
        ref={dialog}
        aria-labelledby={heading}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-[390px] rounded-2xl border border-border bg-card p-5 text-foreground backdrop:bg-black/45"
      >
        <h2 id={heading} className="text-xl font-black [overflow-wrap:anywhere]">
          ‘{criterion?.text ?? trial?.title ?? diary?.title}’ {kind}
          {kind === '일기' ? '를' : '을'} 삭제할까요?
        </h2>
        <div className="my-4 space-y-2 text-[15px] leading-relaxed">
          {criterion ? (
            <p>내 기준 목록과 다음 고민에서 이 문장이 사라져요. 원본 일기와 다른 기준은 그대로 남아요.</p>
          ) : isTrial ? (
            <p>
              {!diary
                ? '이 재판에 입력한 내용이 모두 지워져요.'
                : diary.draft
                  ? '재판과 연결된 미완성 초안도 함께 삭제돼요.'
                  : '저장한 일기와 회고는 다이어리에 독립 일기로 남아요.'}
            </p>
          ) : (
            <>
              {!diary?.draft && (
                <p>
                  일기{diary?.retros.length ? `와 회고 ${diary.retros.length}건이` : '가'} 삭제되고 전시와
                  집계에서 빠져요.
                </p>
              )}
              {data.trials.some((t) => t.evidence?.some((e) => e.diaryId === id)) && (
                <p>이 일기에서 제출한 증거도 친구 화면에서 사라져요.</p>
              )}
              {diary?.trialId && <p>재판의 결정은 남고 초안은 다시 만들어지지 않아요.</p>}
              {criteriaCount > 0 && <p>직접 남긴 기준 {criteriaCount}건은 ‘출처 삭제됨’으로 남아요.</p>}
            </>
          )}
          <p className="font-bold">삭제 후에는 복구할 수 없어요.</p>
          {trial?.sharedId && <p>모두에게 공개한 고민도 재판소에서 함께 삭제돼요.</p>}
          {(failed || problem) && (
            <p role="alert" className="font-bold text-accent">
              {problem || storageError}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <PaperButton variant="outline" onClick={() => dialog.current?.close()}>
            취소
          </PaperButton>
          <PaperButton
            className="border-accent bg-accent text-accent-foreground hover:bg-accent/90"
            disabled={sending}
            onClick={() => void confirm()}
          >
            삭제하기
          </PaperButton>
        </div>
      </dialog>
    </>
  )
}
