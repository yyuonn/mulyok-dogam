'use client'

import { useState } from 'react'
import { addCriterion, editCriterion } from '@/lib/mul/actions'
import { formatDate, uid, won } from '@/lib/mul/format'
import { useMul } from '@/lib/mul/store'
import type { Diary } from '@/lib/mul/types'
import { DraftBar, useDraft, useKeepDraft } from '../draft'
import { Field, PaperButton, PageTitle, textareaClass } from '../primitives'

const FALLBACK_QUESTION = '다음에 꼭 확인하고 싶은 점은 뭐야?'

interface Props {
  diaryId?: string
  criterionId?: string
  question?: string
}

export function CriterionEditor(props: Props) {
  const [round, setRound] = useState(0)
  return <CriterionForm key={round} {...props} onReset={() => setRound((n) => n + 1)} />
}

function CriterionForm({ diaryId, criterionId, question, onReset }: Props & { onReset: () => void }) {
  const { data, update, back, openFrom } = useMul()
  const current = data.criteria.find((c) => c.id === criterionId)
  const diary = data.diaries.find((d) => !d.draft && d.id === (current?.sourceDiaryId ?? diaryId))
  const draft = useDraft(`criterion:${criterionId ?? diaryId}`, () => ({ text: current?.text ?? question ?? '' }), !criterionId)
  const [text, setText] = useState(draft.values.text)
  const { dirty, failed, clear } = useKeepDraft(draft, { text })
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  if (!diary && !current)
    return <p className="py-10 text-center text-muted-foreground">원본 일기를 찾을 수 없어요.</p>

  function save() {
    const value = text.trim()
    if (!value) {
      setError('기준을 한 줄 이상 적어 주세요.')
      document.getElementById('criterion-text')?.focus()
      return
    }
    if (current) {
      if (!update((d) => editCriterion(d, current.id, value))) return
      clear()
      back()
      return
    }
    if (!diary) return
    if (
      !update((d) =>
        addCriterion(d, {
          id: uid('k'),
          text: value,
          category: diary.category,
          sourceDiaryId: diary.id,
          createdAt: Date.now(),
        }),
      )
    )
      return
    clear()
    setSaved(true)
  }

  if (saved && diary) {
    return (
      <div className="flex flex-col items-center gap-5 pt-6 text-center">
        <p className="text-sm font-bold text-primary">도감에 기준을 남겼어요</p>
        <p className="font-hand [overflow-wrap:anywhere] text-[34px] leading-tight text-balance">
          {text.trim()}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          다음에 {diary.category} 고민을 쓰면, 나만 보는 메모로 다시 나타나요.
        </p>
        <div className="flex w-full flex-col gap-2">
          <PaperButton block onClick={() => openFrom('court', { name: 'newTrial' })}>
            다음 고민 올리기
          </PaperButton>
          <PaperButton block variant="outline" onClick={back}>
            {question ? '재판으로 돌아가기' : '일기로 돌아가기'}
          </PaperButton>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 [overflow-wrap:anywhere]">
      <PageTitle sub="다음 구매 때 꼭 확인할 것 하나를 내 말로 적어 두세요.">
        {current ? '내 기준 수정' : '내 기준 만들기'}
      </PageTitle>

      {diary ? <SourceSlip diary={diary} /> : <p>{current?.category} · 출처 삭제됨</p>}
      {current && (
        <p className="text-sm text-muted-foreground">
          저장하면 다음 {current.category} 고민에서 이 기준을 먼저 보여 드려요.
        </p>
      )}

      <Field id="criterion-text" label="다음에 꼭 확인할 것" error={text.trim() ? '' : error}>
        <textarea
          id="criterion-text"
          value={text}
          maxLength={150}
          onChange={(e) => setText(e.target.value)}
          placeholder="예: 노트북과 텀블러를 같이 넣고 지퍼 잠가 보기"
          aria-invalid={!!error && !text.trim()}
          className={textareaClass}
        />
      </Field>

      {question && (
        <p className="text-sm text-muted-foreground">증인이 제안한 질문을 내 말로 다듬어 주세요.</p>
      )}
      {diary && !current && !question && (
        <p className="text-sm text-muted-foreground">기본 질문 · {FALLBACK_QUESTION}</p>
      )}
      <PaperButton block onClick={save}>
        {current ? '수정 저장하기' : '기준 저장하기'}
      </PaperButton>
      {dirty && (
        <DraftBar
          failed={failed}
          onReset={() => {
            clear()
            onReset()
          }}
        />
      )}
    </div>
  )
}

function SourceSlip({ diary }: { diary: Diary }) {
  return (
    <div className="flex items-center justify-between gap-3 border-y border-border py-3 text-sm">
      <span className="flex flex-col">
        <span className="text-xs text-muted-foreground">출처 일기 · {formatDate(diary.date)}</span>
        <span className="font-bold">
          {diary.title} · {diary.decision === 'bought' ? '구매' : '보류'}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-xs text-muted-foreground">{diary.category}</span>
        <span className="font-bold tabular-nums">{won(diary.price)}</span>
      </span>
    </div>
  )
}
