'use client'

import { useEffect, useRef, useState } from 'react'
import { addCriterion } from '@/lib/mul/actions'
import { formatDate, uid, won } from '@/lib/mul/format'
import { AI_KEYWORD } from '@/lib/mul/sample-data'
import { useMul } from '@/lib/mul/store'
import type { Diary } from '@/lib/mul/types'
import { Field, PaperButton, PageTitle, textareaClass } from '../primitives'

type AiState = 'idle' | 'consent' | 'loading' | 'done' | 'error'

const BAG_QUESTION = '매일 들고 다니는 물건을 다 넣고도 가방을 편하게 닫을 수 있을까?'
const GENERIC_QUESTION = '다음에 비슷한 걸 살 때, 무엇을 가장 먼저 확인하면 좋을까?'
const FALLBACK_QUESTION = '다음에 꼭 확인하고 싶은 점은 뭐야?'

export function CriterionEditor({ diaryId }: { diaryId: string }) {
  const { data, update, back, openFrom } = useMul()
  const diary = data.diaries.find((d) => d.id === diaryId)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [ai, setAi] = useState<AiState>('idle')
  const [saved, setSaved] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  if (!diary) return <p className="py-10 text-center text-muted-foreground">원본 일기를 찾을 수 없어요.</p>

  const keyword = (diary.trialId && AI_KEYWORD[diary.trialId]) || diary.title

  function requestQuestion() {
    setAi('loading')
    timer.current = setTimeout(() => {
      setAi(typeof navigator !== 'undefined' && navigator.onLine === false ? 'error' : 'done')
    }, 1100)
  }

  function save() {
    const value = text.trim()
    if (!value) {
      setError('기준을 한 줄 이상 적어 주세요.')
      document.getElementById('criterion-text')?.focus()
      return
    }
    update((d) =>
      addCriterion(d, {
        id: uid('k'),
        text: value,
        category: diary!.category,
        sourceDiaryId: diary!.id,
        createdAt: Date.now(),
      }),
    )
    setSaved(true)
  }

  if (saved) {
    return (
      <div className="flex flex-col items-center gap-5 pt-6 text-center">
        <p className="text-sm font-bold text-primary">도감에 기준을 남겼어요</p>
        <p className="font-hand text-[34px] leading-tight text-balance">{text.trim()}</p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          다음에 {diary.category} 고민을 쓰면, 나만 보는 메모로 다시 나타나요.
        </p>
        <div className="flex w-full flex-col gap-2">
          <PaperButton block onClick={() => openFrom('court', { name: 'newTrial' })}>
            다음 고민 올리기
          </PaperButton>
          <PaperButton block variant="outline" onClick={back}>
            일기로 돌아가기
          </PaperButton>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle sub="다음 구매 때 꼭 확인할 것 하나를 내 말로 적어 두세요.">내 기준 만들기</PageTitle>

      <SourceSlip diary={diary} />

      <Field id="criterion-text" label="다음에 꼭 확인할 것" error={error}>
        <textarea
          id="criterion-text"
          value={text}
          maxLength={80}
          onChange={(e) => setText(e.target.value)}
          placeholder="예: 노트북과 텀블러를 같이 넣고 지퍼 잠가 보기"
          aria-invalid={!!error}
          className={`${textareaClass} font-hand text-2xl`}
        />
      </Field>

      <section aria-labelledby="ai-h" className="flex flex-col gap-3 border-t border-dashed border-border pt-4">
        <h3 id="ai-h" className="text-sm font-bold">
          막막하다면 <span className="font-normal text-muted-foreground">(선택)</span>
        </h3>

        {ai === 'idle' && (
          <PaperButton variant="outline" onClick={() => setAi('consent')} className="self-start">
            AI에게 질문 받기
          </PaperButton>
        )}

        {ai === 'consent' && (
          <AiConsent
            category={diary.category}
            keyword={keyword}
            onConfirm={requestQuestion}
            onCancel={() => setAi('idle')}
          />
        )}

        {ai === 'loading' && <AiLoading />}

        {ai === 'done' && (
          <AiQuestion
            label="질문"
            question={diary.trialId === 'bag' ? BAG_QUESTION : GENERIC_QUESTION}
          />
        )}

        {ai === 'error' && <AiFailure />}
      </section>

      <PaperButton block onClick={save}>
        기준 저장하기
      </PaperButton>
    </div>
  )
}

function SourceSlip({ diary }: { diary: Diary }) {
  return (
    <div className="flex items-center justify-between gap-3 border-y border-foreground/60 py-3 text-sm">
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

export function AiConsent({
  category,
  keyword,
  onConfirm,
  onCancel,
}: {
  category: string
  keyword: string
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <div role="region" aria-labelledby="consent-h" className="flex flex-col gap-3 border-2 border-foreground p-4">
      <div className="flex items-center justify-between gap-2">
        <h4 id="consent-h" className="font-black">
          보내기 전에 확인해 주세요
        </h4>
        <span className="shrink-0 border border-accent px-1.5 py-0.5 text-[11px] font-bold text-accent">
          시연용 예시 · 실제 전송 없음
        </span>
      </div>
      <p className="text-sm leading-relaxed">
        아래 두 항목만 보내요. 일기 원문, 금액, 날짜는 보내지 않아요.
      </p>
      <ul className="flex flex-col gap-1 border-y border-dashed border-border py-2 text-sm">
        <li>
          <span className="font-bold">분야</span> · {category}
        </li>
        <li>
          <span className="font-bold">상황</span> · {keyword}
        </li>
      </ul>
      <p className="text-sm leading-relaxed text-muted-foreground">
        무료 서비스로 제공돼서, 입력과 출력이 서비스 개선에 활용되거나 사람이 검토할 수 있어요.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <PaperButton variant="outline" onClick={onCancel}>
          취소
        </PaperButton>
        <PaperButton onClick={onConfirm}>확인하고 받기</PaperButton>
      </div>
    </div>
  )
}

export function AiLoading() {
  return (
    <p role="status" className="flex min-h-12 items-center gap-2 text-sm text-muted-foreground">
      <span className="font-mono tracking-widest motion-safe:animate-pulse" aria-hidden="true">
        . . .
      </span>
      질문을 고르는 중이에요
    </p>
  )
}

export function AiQuestion({ label, question }: { label: string; question: string }) {
  return (
    <div role="status" className="flex flex-col gap-1 border-l-0 bg-muted px-4 py-3">
      <span className="text-xs font-bold text-muted-foreground">{label}</span>
      <p className="text-[17px] leading-relaxed font-bold">{question}</p>
      <p className="text-xs text-muted-foreground">답을 위 칸에 내 말로 다듬어 적어 보세요.</p>
    </div>
  )
}

export function AiFailure() {
  return (
    <div className="flex flex-col gap-2">
      <p role="alert" className="text-sm font-bold text-accent">
        질문을 가져오지 못했어요. 직접 쓰던 내용은 그대로 있어요.
      </p>
      <AiQuestion label="기본 질문" question={FALLBACK_QUESTION} />
    </div>
  )
}
