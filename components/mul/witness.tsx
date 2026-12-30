'use client'

import { useRef, useState } from 'react'
import { evidenceKey, groupEvidence, publicEvidence, replaceEvidence, setEvidence, submitEvidence, validEvidence, witnessInput } from '@/lib/ai/prepare'
import { EVIDENCE_LIMIT } from '@/lib/court/rules'
import { formatDate, todayISO } from '@/lib/mul/format'
import { memoFor, savedDiaries } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import type { Trial, Evidence } from '@/lib/mul/types'
import { AiRequest } from './ai-request'
import { useDraft, useKeepDraft } from './draft'
import { EvidencePicker } from './evidence-picker'
import { PaperButton } from './primitives'
import { FriendPreview } from './screens/new-trial'

const modal =
  'fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-[410px] overflow-y-auto rounded-2xl border border-border bg-card p-5 text-foreground backdrop:bg-background'

function Fallback({ trial }: { trial: Trial }) {
  const { data, push } = useMul()
  const memo = memoFor(data, trial.category)
  const source = memo?.source ?? savedDiaries(data).find(
    (diary) => diary.category === trial.category && diary.trialId !== trial.id,
  )
  return (
    <aside className="space-y-2 border-l-2 border-border pl-3 text-sm [overflow-wrap:anywhere]">
      {memo && (
        <p>
          {memo.kind === 'criterion' ? '내 기준 · ' + memo.criterion.text : memo.label + ' · ' + memo.text}
        </p>
      )}
      {source && (
        <PaperButton variant="quiet" onClick={() => push({ name: 'diaryDetail', id: source.id })}>
          {memo?.source ? '원본 일기 보기' : `같은 분야 일기 보기 · ${source.title}`}
        </PaperButton>
      )}
      <p>기본 질문 · 다음에 꼭 확인하고 싶은 점은 뭐야?</p>
    </aside>
  )
}

function SubmitEvidence({ trial, item }: { trial: Trial; item: Evidence }) {
  const { data, update, storageError } = useMul()
  const dialog = useRef<HTMLDialogElement>(null)
  const submitted = publicEvidence(data, trial)
  if (trial.visibility === 'private') return null
  if (submitted.some((e) => e.diaryId === item.diaryId && e.excerpt === item.excerpt))
    return <p className="font-bold text-primary">✓ 증거로 제출했어요.</p>
  if (submitted.length >= EVIDENCE_LIMIT)
    return <p>증거는 {EVIDENCE_LIMIT}개까지 제출할 수 있어요. 아래에서 기존 증거를 먼저 철회해 주세요.</p>
  return (
    <>
      <PaperButton block variant="outline" onClick={() => dialog.current?.showModal()}>
        증거 제출하기
      </PaperButton>
      <dialog ref={dialog} aria-label="제출할 증거 확인" className={modal}>
        <h3 className="text-xl font-black">이 발췌를 공개할까요?</h3>
        <p className="my-3 text-sm">
          {trial.sharedId
            ? '지금 모두에게 공개 중인 고민이에요. 아래 상품명과 문장을 누구나 바로 볼 수 있어요.'
            : '아래 상품명과 문장만 증거로 써요. ‘모두에게 공개하기’를 누르면 다른 사람도 볼 수 있어요.'}
        </p>
        <figure className="space-y-2 border-y border-dashed border-border py-4">
          <figcaption className="font-black">{item.title}</figcaption>
          <blockquote className="whitespace-pre-wrap">“{item.excerpt}”</blockquote>
        </figure>
        <p className="mt-2 text-xs text-muted-foreground">
          개인정보가 없는지 확인해 주세요. 원본 일기와 질문은 공개되지 않아요.
        </p>
        {storageError && <p role="alert">{storageError}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <PaperButton variant="outline" onClick={() => dialog.current?.close()}>
            취소
          </PaperButton>
          <PaperButton
            onClick={() => {
              if (update((d) => submitEvidence(d, trial.id, item))) dialog.current?.close()
            }}
          >
            제출 확정
          </PaperButton>
        </div>
      </dialog>
    </>
  )
}

export function WitnessPanel({ trial }: { trial: Trial }) {
  const { data, mode, push } = useMul()
  if (mode === 'off') return <Fallback trial={trial} />
  if (!data.settings.aiEnabled)
    return (
      <div className="flex flex-col items-start gap-3">
        <Fallback trial={trial} />
        <p className="text-sm">AI 증인은 지난 일기에서 이 고민과 관련된 기록을 찾아 줘요. AI 기능을 켜야 부를 수 있어요.</p>
        <PaperButton variant="outline" onClick={() => push({ name: 'settings' })}>
          AI 켜러 가기
        </PaperButton>
      </div>
    )
  const today = todayISO()
  const { input, sources, hasRecords, start } = witnessInput(data, trial, today)
  const fallback = <Fallback trial={trial} />
  return (
    <div className="space-y-3 [overflow-wrap:anywhere]">
      <p className="text-sm text-muted-foreground">
        증인 후보 · {formatDate(start)} ~ {formatDate(today)}
      </p>
      {!sources.length ? (
        <>
          <p>{hasRecords ? '이번 고민과 관련된 과거 소비 내역이 없어요.' : '과거 소비 내역이 없어요.'}</p>
          <p className="text-sm">같은 분야의 다른 일기에 후기나 회고를 남기면 AI 증인을 부를 수 있어요.</p>
          {fallback}
        </>
      ) : (
        <>
          <p className="text-sm font-bold">
            관련 기록이 {sources.length}건 있어요. 증인은 나만 볼 수 있어요.
          </p>
          <AiRequest
            feature="witness"
            source={trial.id}
            input={input}
            sourceIds={sources.map((s) => s.diary.id)}
            period={start}
            action="증인 요청"
            fallback={fallback}
          >
            {(r) =>
              r.matches.length ? (
                <div className="space-y-4">
                  <div className="border-b border-border pb-3">
                    <h4 className="text-xs font-bold text-muted-foreground">AI 질문</h4>
                    <p className="mt-1 font-hand text-3xl leading-tight">{r.question}</p>
                  </div>
                  {r.matches.map((m) => {
                    const { diary, date, kind, excerpt } = sources[m.number - 1]
                    return (
                      <article
                        key={diary.id}
                        className="space-y-3 rounded-xl border border-border bg-background p-3 text-sm"
                      >
                        <h4 className="text-lg font-black">{diary.title}</h4>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(diary.date)} · {diary.decision === 'bought' ? '구매' : '보류'} · {kind}
                          {kind === '회고' ? ' ' + formatDate(date) : ''}
                        </p>
                        <blockquote className="border-l-2 border-primary pl-3 text-base whitespace-pre-wrap">
                          “{excerpt}”
                        </blockquote>
                        <p>관련 이유 · {m.reason}</p>
                        <PaperButton
                          variant="quiet"
                          onClick={() => push({ name: 'diaryDetail', id: diary.id })}
                        >
                          원본 일기 보기
                        </PaperButton>
                        <PaperButton
                          block
                          onClick={() => push({ name: 'criterion', diaryId: diary.id, question: r.question })}
                        >
                          내 기준으로 남기기
                        </PaperButton>
                        <SubmitEvidence
                          trial={trial}
                          item={{ diaryId: diary.id, title: diary.title, excerpt }}
                        />
                      </article>
                    )
                  })}
                </div>
              ) : (
                <>
                  <p>관련된 기록을 찾지 못했어요.</p>
                  {fallback}
                </>
              )
            }
          </AiRequest>
        </>
      )}
    </div>
  )
}

// Any number of lines is checked first and confirmed together. Unconfirmed checks are kept like other unsaved writing.
function EvidenceChooser({ trial }: { trial: Trial }) {
  const { data, update, storageError } = useMul()
  const dialog = useRef<HTMLDialogElement>(null)
  // Lines confirmed before evidence became public start unchecked, so they are only shared if picked again.
  const current = trial.sharedId && trial.sharedEvidence === undefined ? [] : publicEvidence(data, trial)
  const draft = useDraft(`picks:${trial.id}`, () => ({ picked: current }), false)
  const [picked, setPicked] = useState(() => validEvidence(data, draft.values.picked))
  const { dirty, clear } = useKeepDraft(draft, { picked })
  return (
    <EvidencePicker trialId={trial.id} picked={picked} onChange={setPicked} startOpen={dirty}>
      {dirty && (
        <PaperButton block onClick={() => dialog.current?.showModal()}>
          {picked.length ? `고른 문장 ${picked.length}개 증거로 내기` : '증거 모두 빼기'}
        </PaperButton>
      )}
      <dialog ref={dialog} aria-label="제출할 증거 확인" className={modal}>
        <h3 className="text-xl font-black">
          {picked.length ? `문장 ${picked.length}개를 증거로 낼까요?` : '제출한 증거를 모두 뺄까요?'}
        </h3>
        {picked.length > 0 && (
          <>
            <p className="my-3 text-sm">
              {trial.sharedId
                ? '지금 모두에게 공개 중인 고민이에요. 아래 상품명과 문장을 누구나 바로 볼 수 있어요.'
                : '아래 상품명과 문장만 증거로 써요. ‘모두에게 공개하기’를 누르면 다른 사람도 볼 수 있어요.'}
            </p>
            {groupEvidence(picked).map(({ title, lines }) => (
              <figure key={title} className="space-y-2 border-t border-dashed border-border py-3 wrap-anywhere">
                <figcaption className="font-black">{title}</figcaption>
                {lines.map((line) => (
                  <blockquote key={line}>“{line}”</blockquote>
                ))}
              </figure>
            ))}
            <p className="text-xs text-muted-foreground">개인정보가 없는지 확인해 주세요. 고르지 않은 일기 내용은 공개되지 않아요.</p>
          </>
        )}
        {storageError && <p role="alert">{storageError}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <PaperButton variant="outline" onClick={() => dialog.current?.close()}>
            취소
          </PaperButton>
          <PaperButton
            onClick={() => {
              if (!update((d) => replaceEvidence(d, trial.id, picked))) return
              clear()
              dialog.current?.close()
            }}
          >
            {picked.length ? '제출 확정' : '모두 빼기'}
          </PaperButton>
        </div>
      </dialog>
    </EvidencePicker>
  )
}

// Sharing is independent of AI consent. Withdrawal stays available after a decision or disabling AI.
export function EvidencePanel({ trial }: { trial: Trial }) {
  const { data, update } = useMul()
  const [preview, setPreview] = useState(false)
  if (trial.visibility === 'private') return null
  const evidence = publicEvidence(data, trial)
  if (!evidence.length && trial.isExample && trial.decision) return null
  return (
    <section className="space-y-3 [overflow-wrap:anywhere]" aria-label="공개 카드 관리">
      {!trial.decision && <EvidenceChooser key={evidenceKey(data, trial)} trial={trial} />}
      {evidence.map((item) => (
        <div key={item.diaryId + item.excerpt} className="border-t border-dashed border-border pt-3 text-sm">
          <p className="font-bold">제출한 증거 · {item.title}</p>
          <blockquote className="whitespace-pre-wrap">“{item.excerpt}”</blockquote>
          <PaperButton variant="quiet" onClick={() => update((d) => setEvidence(d, trial.id, item, false))}>
            증거 철회
          </PaperButton>
        </div>
      ))}
      <PaperButton block variant="outline" onClick={() => setPreview(true)}>
        친구 화면 열기
      </PaperButton>
      {preview && (
        <dialog
          aria-label="친구 화면"
          ref={(el) => {
            if (el && !el.open) el.showModal()
          }}
          onClose={() => setPreview(false)}
          className={modal}
        >
          <FriendPreview
            title={trial.title}
            price={trial.price}
            category={trial.category}
            worry={trial.worry}
            visibility={trial.visibility}
            context={trial.context}
            evidence={evidence.map(({ title, excerpt }) => ({ title, excerpt }))}
          />
          <PaperButton
            block
            className="mt-4"
            onClick={(event) => event.currentTarget.closest('dialog')?.close()}
          >
            닫기
          </PaperButton>
        </dialog>
      )}
    </section>
  )
}
