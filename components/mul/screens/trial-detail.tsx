'use client'

import { useCallback, useState } from 'react'
import { decideTrial } from '@/lib/mul/actions'
import { uid } from '@/lib/mul/format'
import { voteCounts } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import type { Decision, Trial } from '@/lib/mul/types'
import { CaseSheet, CommentForm, CommentList, Tally, VotePanel } from '../case-sheet'
import { DecisionButtons, DecisionSheet } from '../decision-sheet'
import { PaperButton, Stamp } from '../primitives'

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
      <section className="border border-border bg-background px-4 pt-4 pb-5">
        <CaseSheet trial={trial}>
          {trial.decision ? (
            <div className="mt-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-muted-foreground">종결된 재판 · 내 표 포함</span>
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
        <section aria-labelledby="review-h" className="flex flex-col gap-2 border-l-0 border-t-2 border-foreground pt-4">
          <h2 id="review-h" className="text-sm font-bold text-muted-foreground">
            의뢰인 후기
          </h2>
          <blockquote className="font-hand text-3xl leading-snug">
            {'“'}
            {trial.review}
            {'”'}
          </blockquote>
        </section>
      )}

      <section aria-labelledby="opinions-h" className="flex flex-col gap-3">
        <h2 id="opinions-h" className="text-xl font-black">
          배심원 의견 <span className="tabular-nums text-primary">{trial.comments.length}</span>
        </h2>
        <CommentList trial={trial} />
        {!trial.decision && <CommentForm trialId={trial.id} />}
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
      update((d) => decideTrial(d, trial.id, decision, diaryId))
      setSheet(true)
    },
    [trial.decision, trial.id, diary?.id, update],
  )

  const closeSheet = useCallback(() => setSheet(false), [])

  function writeDiary() {
    setSheet(false)
    const target = diary ?? data.diaries.find((x) => x.trialId === trial.id)
    if (target) push(target.draft ? { name: 'diaryEdit', id: target.id } : { name: 'diaryDetail', id: target.id })
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="border border-border bg-background px-4 pt-4 pb-5">
        <CaseSheet trial={trial}>
          <p className="mt-3 text-sm text-muted-foreground">
            공개 범위 · {VIS_LABEL[trial.visibility]}
            {!trial.isExample && ' · 이 브라우저에만 저장됨'}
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
                    <h3 className="text-sm font-bold text-muted-foreground">배심원 의견 {trial.comments.length}</h3>
                    <CommentList trial={trial} highlightFirst />
                  </div>
                </div>
              )}
            </div>
          )}

          {!trial.isExample && !isPrivate && !trial.decision && (
            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
              <p className="text-[15px] leading-relaxed">
                아직 의견이 없어요. 표가 없어도 지금 바로 결정할 수 있어요.
              </p>
              <Tally buy={0} wait={0} hideRatio />
            </div>
          )}
        </CaseSheet>
      </section>

      {trial.decision ? (
        <section className="flex flex-col items-center gap-4 border-t-2 border-foreground pt-5 text-center">
          <Stamp large>{trial.decision === 'bought' ? '구매' : '보류'}</Stamp>
          <p className="text-[15px] text-muted-foreground">판결이 기록됐어요. 사연은 다이어리에 있어요.</p>
          {diary && (
            <PaperButton block onClick={writeDiary}>
              {diary.draft ? '일기 이어 쓰기' : '일기 보기'}
            </PaperButton>
          )}
        </section>
      ) : isPrivate ? (
        <section aria-labelledby="private-q" className="flex flex-col gap-4 border-t-2 border-foreground pt-5">
          <h2 id="private-q" className="font-hand text-3xl leading-snug">
            지금 꼭 필요한 이유가 있어?
          </h2>
          <p className="text-sm text-muted-foreground">비공개 고민이라 혼자 판결해요. 아무에게도 보이지 않아요.</p>
          <DecisionButtons onChoose={choose} />
        </section>
      ) : (
        <PaperButton block onClick={() => setSheet(true)}>
          지금 결정하기
        </PaperButton>
      )}

      {sheet && (
        <DecisionSheet trial={trial} onClose={closeSheet} onChoose={choose} onWrite={writeDiary} />
      )}
    </div>
  )
}
