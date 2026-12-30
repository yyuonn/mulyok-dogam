'use client'

import { Clerk } from '../characters'

import { won } from '@/lib/mul/format'
import { useMul, type CourtTab } from '@/lib/mul/store'
import type { Trial } from '@/lib/mul/types'
import { cn } from '@/lib/utils'
import { CaseSheet, VotePanel } from '../case-sheet'
import { PaperButton, Stamp } from '../primitives'
import { SharedList } from '../shared-court'

const TABS: { id: CourtTab; label: string }[] = [
  { id: 'live', label: '진행 중' },
  { id: 'mine', label: '내 재판' },
  { id: 'joined', label: '참여한 재판' },
]

export function CourtScreen() {
  const { data, courtTab, setCourtTab, push } = useMul()
  const live = data.trials.filter((t) => t.owner === 'other' && !t.decision)
  const mine = data.trials.filter((t) => t.owner === 'me')
  const joined = data.trials.filter((t) => t.owner === 'other' && (t.myVote || t.comments.some(c => c.mine)))
  const reviews = data.trials.filter(t => t.owner === 'other' && t.isExample && t.decision && t.review && !joined.includes(t))
  const draft = data.diaries.find(d => d.draft && d.trialId)

  return (
    <div className="flex flex-col">
      {courtTab === 'live' && !draft && (
        <div className="world-print mb-3 flex items-center gap-3 rounded-2xl bg-muted px-4 py-2 [@media(max-height:820px)]:mb-2 [@media(max-height:820px)]:py-0.5">
          <Clerk className="w-14 [@media(max-height:820px)]:w-11" />
          <p className="text-sm font-bold"><span className="block text-xs text-primary">지갑 서기 모아</span>오늘의 고민에 한 표 주세요!</p>
        </div>
      )}
      {draft && (
        <button
          type="button"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-dashed border-primary bg-muted px-3 py-3 text-left"
          onClick={() => push({ name: 'diaryEdit', id: draft.id })}
        >
          <span className="min-w-0 truncate font-bold">{draft.title} · {won(draft.price)}</span>
          <span className="shrink-0 text-sm font-bold text-primary">초안 이어 쓰기</span>
        </button>
      )}
      <div role="tablist" aria-label="재판 서류철" className="flex items-end gap-1">
        {TABS.map((t) => {
          const active = courtTab === t.id
          return (
            <button
              key={t.id}
              id={`court-tab-${t.id}`}
              role="tab"
              type="button"
              aria-selected={active}
              aria-controls="court-panel"
              onClick={() => setCourtTab(t.id)}
              className={cn(
                'relative min-h-11 flex-1 border border-b-0 px-2 text-[15px] transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                active
                  ? 'z-10 -mb-px rounded-t-2xl border-border bg-card pb-px font-black text-primary'
                  : 'rounded-t-2xl border-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div
        id="court-panel"
        role="tabpanel"
        aria-labelledby={`court-tab-${courtTab}`}
        className="rounded-b-2xl border border-border bg-card px-4 pt-4 pb-5"
      >
        {courtTab === 'live' &&
          live.map((trial) => (
            <CaseSheet key={trial.id} trial={trial}>
              <VotePanel trial={trial} />
              <div className="mt-1 flex items-center justify-between gap-2 border-t border-border pt-3">
                <PaperButton variant="quiet" onClick={() => push({ name: 'trial', id: trial.id })}>
                  의견 {trial.comments.length}개 보기
                </PaperButton>
                <PaperButton variant="outline" onClick={() => push({ name: 'newTrial' })} className="px-3">
                  + 내 고민 올리기
                </PaperButton>
              </div>
            </CaseSheet>
          ))}

        {courtTab === 'live' && <SharedList />}

        {courtTab === 'mine' && (
          <Ledger
            trials={mine}
            empty="아직 올린 고민이 없어요."
            onOpen={(id) => push({ name: 'trial', id })}
            onNew={() => push({ name: 'newTrial' })}
          />
        )}

        {courtTab === 'joined' && (
          <>
            <Ledger
              trials={joined}
              empty="아직 참여한 재판이 없어요. 한 표나 의견을 남겨 보세요."
              onOpen={(id) => push({ name: 'trial', id })}
              onNew={() => push({ name: 'newTrial' })}
            />
            <SharedList key="joined" view="joined" />
            {reviews.length > 0 && (
              <section className="mt-6 border-t border-dashed border-border pt-4">
                <h2 className="text-sm font-bold text-muted-foreground">종료된 재판 · 예시 후기</h2>
                {reviews.map(t => (
                  <PaperButton key={t.id} block variant="quiet" className="justify-between px-0"
                    onClick={() => push({ name: 'trial', id: t.id })}>
                    <span>{t.title}</span><span className="text-sm">후기 보기 →</span>
                  </PaperButton>
                ))}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Ledger({
  trials,
  empty,
  onOpen,
  onNew,
}: {
  trials: Trial[]
  empty: string
  onOpen: (id: string) => void
  onNew: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      {trials.length === 0 ? (
        <p className="py-6 text-center text-[15px] leading-relaxed text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col border-t border-border">
          {trials.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onOpen(t.id)}
                className="flex min-h-20 w-full items-center gap-3 border-b border-border py-3 text-left hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex flex-1 flex-col gap-1">
                  <span className="flex items-center gap-2 font-mono text-xs text-accent">
                    No.{t.caseNo}
                    {t.isExample && <span className="font-sans font-bold text-muted-foreground">예시</span>}
                  </span>
                  <span className="text-lg leading-tight font-black">{t.title}</span>
                  <span className="text-sm text-muted-foreground">
                    {t.category} · <span className="tabular-nums">{won(t.price)}</span>
                  </span>
                  {t.owner === 'other' && (
                    <span className="text-sm font-bold text-primary">
                      {t.myVote ? `내 표 · ${t.myVote === 'buy' ? '사도 좋겠어' : '조금 더 고민해 봐'}` : '의견을 남겼어요'}
                    </span>
                  )}
                </span>
                {t.decision ? (
                  <Stamp>{t.decision === 'bought' ? '구매' : '보류'}</Stamp>
                ) : (
                  <span className="text-sm font-bold text-primary">심리 중</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <PaperButton variant="outline" block onClick={onNew}>
        + 내 고민 올리기
      </PaperButton>
    </div>
  )
}
