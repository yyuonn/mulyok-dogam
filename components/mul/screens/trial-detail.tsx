'use client'

import { useCallback, useState } from 'react'
import { decideTrial } from '@/lib/mul/actions'
import { formatDate, uid } from '@/lib/mul/format'
import { voteCounts } from '@/lib/mul/selectors'
import { ClerkPanel } from '../ai-panels'
import { WitnessPanel, EvidencePanel } from '../witness'
import { useMul } from '@/lib/mul/store'
import type { Decision, Trial } from '@/lib/mul/types'
import { CaseSheet, CommentForm, CommentList, Tally, VotePanel } from '../case-sheet'
import { DeleteRecord } from '../delete-record'
import { DecisionButtons, DecisionSheet } from '../decision-sheet'
import { PaperButton, Stamp } from '../primitives'
import { SharePanel } from '../shared-court'

const VIS_LABEL = { public: '전체 공개', friends: '친구와 지인', private: '비공개' } as const

export function TrialDetail({ id }: { id: string }) {
  const { data } = useMul()
  const trial = data.trials.find((t) => t.id === id)
  if (!trial) return <p className="py-10 text-center text-muted-foreground">사건 기록을 찾을 수 없어요.</p>
  return trial.owner === 'other' ? <OtherTrial trial={trial} /> : <MyTrial trial={trial} />
}

function OtherTrial({ trial }: { trial: Trial }) {
  const counts = voteCounts(trial)
  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border bg-card px-4 pt-4 pb-5">
        <CaseSheet trial={trial}>
          {trial.decision ? (
            <div className="mt-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-muted-foreground">
                  종결된 재판 · {trial.myVote ? '내 표 포함' : '예시 득표'}
                </span>
                <Stamp>{trial.decision === 'bought' ? '구매' : '보류'}</Stamp>
              </div>
              <Tally buy={counts.buy} wait={counts.wait} />
            </div>
          ) : (
            <VotePanel trial={trial} />
          )}
        </CaseSheet>
      </section>

      {trial.review && (
        <details className="border-t border-border pt-2">
          <summary className="cursor-pointer py-3 font-bold">의뢰인 후기 · 예시</summary>
          <blockquote className="font-hand text-3xl leading-snug">“{trial.review}”</blockquote>
        </details>
      )}

      <section aria-labelledby="opinions-h" className="flex flex-col gap-3">
        <h2 id="opinions-h" className="text-xl font-black">
          배심원 의견 <span className="tabular-nums text-primary">{trial.comments.length}</span>
        </h2>
        <CommentList trial={trial} />
        {!trial.decision && <CommentForm trialId={trial.id} />}
        {!trial.decision && <ClerkPanel trial={trial} />}
      </section>
    </div>
  )
}

function MyTrial({ trial }: { trial: Trial }) {
  const { data, update, push } = useMul()
  const [sheet, setSheet] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const counts = voteCounts(trial)
  const diary = data.diaries.find((x) => x.trialId === trial.id)
  const isPrivate = trial.visibility === 'private'

  const choose = useCallback(
    (decision: Decision) => {
      if (trial.decision) return
      const diaryId = diary?.id ?? uid('d')
      if (!update((d) => decideTrial(d, trial.id, decision, diaryId))) return
      setSheet(true)
    },
    [trial.decision, trial.id, diary?.id, update],
  )

  const closeSheet = useCallback(() => setSheet(false), [])

  function writeDiary() {
    setSheet(false)
    const target = diary ?? data.diaries.find((x) => x.trialId === trial.id)
    if (target)
      push(target.draft ? { name: 'diaryEdit', id: target.id } : { name: 'diaryDetail', id: target.id })
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border bg-card px-4 pt-4 pb-5">
        <CaseSheet trial={trial}>
          <p className="mt-3 text-sm text-muted-foreground">
            공개 범위 · {trial.sharedId ? '모두에게 공개 중' : VIS_LABEL[trial.visibility]}
            {!trial.isExample && !trial.sharedId && ' · 이 브라우저에만 저장됨'}
          </p>

          {trial.isExample && !trial.decision && (
            <div className="mt-4 flex flex-col gap-4 border-t border-border pt-3">
              <PaperButton
                variant="quiet"
                aria-expanded={revealed}
                onClick={() => setRevealed((v) => !v)}
                className="self-start"
              >
                {revealed ? '예시 결과 접기' : '예시 결과 보기'}
              </PaperButton>
              {revealed && (
                <div className="flex flex-col gap-4">
                  <Tally buy={counts.buy} wait={counts.wait} />
                  <div>
                    <h3 className="text-sm font-bold text-muted-foreground">
                      배심원 의견 {trial.comments.length}
                    </h3>
                    <CommentList trial={trial} highlightFirst />
                  </div>
                </div>
              )}
            </div>
          )}

          {!trial.isExample && !isPrivate && !trial.decision && !trial.sharedId && (
            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
              <p className="text-[15px] leading-relaxed">
                아직 0표예요. 의견을 기다리지 않고 바로 결정해도 돼요.
              </p>
              <Tally buy={0} wait={0} hideRatio />
            </div>
          )}
        </CaseSheet>
      </section>

      {trial.decision ? (
        <section className="flex flex-col items-center gap-4 border-t border-border pt-5 text-center">
          <Stamp large>{trial.decision === 'bought' ? '구매' : '보류'}</Stamp>
          {trial.decidedAt && (
            <p className="text-sm font-bold tabular-nums">결정일 · {formatDate(trial.decidedAt)}</p>
          )}
          <p className="text-[15px] text-muted-foreground">
            {diary
              ? '판결이 기록됐어요. 사연은 다이어리에 있어요.'
              : '결정은 남아 있어요. 연결된 일기는 삭제됐어요.'}
          </p>
          {diary && (
            <PaperButton block onClick={writeDiary}>
              {diary.draft ? '일기 이어 쓰기' : '일기 보기'}
            </PaperButton>
          )}
        </section>
      ) : isPrivate ? (
        <section
          aria-labelledby="private-q"
          className="flex flex-col gap-4 border-t border-border pt-5"
        >
          <h2 id="private-q" className="font-hand text-3xl leading-snug">
            지금 꼭 필요한 이유가 있어?
          </h2>
          <p className="text-sm text-muted-foreground">
            비공개 고민이라 혼자 판결해요. 아무에게도 보이지 않아요.
          </p>
          <DecisionButtons onChoose={choose} />
        </section>
      ) : (
        <PaperButton block onClick={() => setSheet(true)}>
          지금 결정하기
        </PaperButton>
      )}

      <EvidencePanel trial={trial} />
      {!trial.decision && <WitnessPanel trial={trial} />}
      <SharePanel trial={trial} />
      {!trial.isExample && (
        <div className="grid grid-cols-2 gap-2 border-t border-border pt-4">
          <PaperButton
            variant="outline"
            disabled={!!trial.sharedId}
            onClick={() => push({ name: 'trialEdit', id: trial.id })}
          >
            재판 수정
          </PaperButton>
          <DeleteRecord kind="재판" id={trial.id} />
        </div>
      )}

      {sheet && <DecisionSheet trial={trial} onClose={closeSheet} onChoose={choose} onWrite={writeDiary} />}
    </div>
  )
}
