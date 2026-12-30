'use client'

import { Clerk } from './characters'
import { useRef, useState } from 'react'
import { type Input } from '@/lib/ai/contracts'
import { useMul } from '@/lib/mul/store'
import type { Trial } from '@/lib/mul/types'
import { AiRequest } from './ai-request'
import { ChoiceGroup, PaperButton } from './primitives'

function useAIEnabled() {
  const { data, mode } = useMul()
  return mode !== 'off' && data.settings.aiEnabled
}

export function ClerkPanel({ trial }: { trial: Trial }) {
  const { data } = useMul()
  if (!useAIEnabled()) return null
  const hasResult = data.aiResults?.some((r) => r.feature === 'clerk' && r.source === trial.id)
  const changed = trial.clerkOutdated && !hasResult
  const comments = trial.comments.map((c) => c.text.trim()).filter(Boolean)
  if (comments.length < 3)
    return (
      <p className="text-sm text-muted-foreground">
        서기가 의견을 정리하려면 댓글이 {3 - comments.length}개 더 필요해요.
      </p>
    )
  return (
    <div className="space-y-3">
      {changed && (
        <p role="status" className="text-sm font-bold text-primary">
          새 댓글이 있어요. 요청하면 의견서를 다시 정리해요.
        </p>
      )}
      <AiRequest
        feature="clerk"
        source={trial.id}
        input={{ worry: trial.worry, comments }}
        action={changed ? '새 의견 반영하기' : '의견 정리 요청'}
        fallback={<p className="text-sm">위에서 댓글 원문과 현재 득표를 확인할 수 있어요.</p>}
      >
        {(r) => (
          <>
            <div className="flex items-center gap-3">
              <Clerk className="w-12" />
              <h4 className="font-black">종합 의견서</h4>
            </div>
            <p className="text-xs text-muted-foreground">
              {comments.length}개 댓글 요약{trial.comments.some((c) => !c.mine) ? ' · 예시 포함' : ''} · 득표
              수는 위 투표판에서 확인해요.
            </p>
            <p>찬성 근거 · {r.buy.join(' ') || '해당 의견 없음'}</p>
            <p>보류 근거 · {r.wait.join(' ') || '해당 의견 없음'}</p>
            <p>쟁점 · {r.issue}</p>
          </>
        )}
      </AiRequest>
    </div>
  )
}

type Style = Input<'diary'>['style']
export function WriterPanel({
  source,
  product,
  decision,
  reason,
  feeling,
  result,
  body,
  apply,
}: Omit<Input<'diary'>, 'style'> & { source: string; body: string; apply: (draft: string) => void }) {
  const [style, setStyle] = useState<Style>('담백')
  if (!useAIEnabled()) return null
  const input = {
    product,
    decision,
    style,
    ...(reason?.trim() ? { reason } : {}),
    ...(feeling?.trim() ? { feeling } : {}),
    ...(result?.trim() ? { result } : {}),
  }
  return (
    <div className="space-y-3">
      <ChoiceGroup<Style>
        legend="작가 문체"
        name="writer-style"
        value={style}
        onChange={setStyle}
        options={(['감성', '담백', '유머'] as const).map((value) => ({ value, label: value }))}
      />
      <AiRequest feature="diary" source={source} input={input} action="일기 초안 요청">
        {(r) => <DraftPreview draft={r.draft} body={body} apply={apply} />}
      </AiRequest>
    </div>
  )
}

function DraftPreview({
  draft,
  body,
  apply,
}: {
  draft: string
  body: string
  apply: (value: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <p className="font-bold">초안 미리보기</p>
      <p className="whitespace-pre-wrap leading-relaxed">{draft}</p>
      <p className="text-xs text-muted-foreground">
        AI 초안 · {draft.length}자 · 사실과 선택이 맞는지 확인해 주세요.
      </p>
      <PaperButton
        block
        variant="outline"
        disabled={body === draft}
        onClick={() => (body.trim() ? dialog.current?.showModal() : apply(draft))}
      >
        {body === draft ? '본문에 적용했어요' : '본문에 적용하기'}
      </PaperButton>
      <dialog
        ref={dialog}
        aria-labelledby="replace-draft"
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-[390px] rounded-2xl border border-border bg-card p-5 text-foreground backdrop:bg-black/45"
      >
        <h4 id="replace-draft" className="text-xl font-black">
          기존 본문을 바꿀까요?
        </h4>
        <p className="my-4">지금까지 쓴 본문이 AI 초안으로 바뀌어요. 저장하기 전에 다시 고칠 수 있어요.</p>
        <div className="grid grid-cols-2 gap-2">
          <PaperButton variant="outline" onClick={() => dialog.current?.close()}>
            취소
          </PaperButton>
          <PaperButton
            onClick={() => {
              dialog.current?.close()
              apply(draft)
            }}
          >
            본문 교체
          </PaperButton>
        </div>
      </dialog>
    </>
  )
}
