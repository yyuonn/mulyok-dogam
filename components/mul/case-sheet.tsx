'use client'

import { useState, type KeyboardEvent } from 'react'
import { addComment, voteTrial } from '@/lib/mul/actions'
import { won } from '@/lib/mul/format'
import { itemFor } from '@/lib/mul/items'
import { voteCounts } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import type { Trial, Vote } from '@/lib/mul/types'
import { cn } from '@/lib/utils'
import { useDraftText } from './draft'
import { ItemArt } from './item-art'
import { ExampleTag, PaperButton, Transcript, inputClass } from './primitives'

export function CaseSheet({ trial, children }: { trial: Trial; children?: React.ReactNode }) {
  return (
    <article aria-labelledby={`title-${trial.id}`} className="relative flex flex-col">
      <div className="flex items-center justify-between gap-2">
        {trial.isExample ? <ExampleTag /> : <span className="text-xs font-bold text-muted-foreground">내 사건</span>}
        <span className="font-mono text-xs tracking-wider text-accent">사건 제{trial.caseNo}호</span>
      </div>
      <figure className="mt-5 flex flex-col items-center gap-4 [@media(max-height:820px)]:mt-2 [@media(max-height:820px)]:gap-2">
        <ItemArt
          kind={trial.art === 'tumblerBag' ? 'tumblerBag' : itemFor(trial.title, trial.category)}
          className="h-36 max-w-full [@media(max-height:820px)]:h-24"
        />
        {trial.lines.length > 0 && (
          <figcaption className="w-full border-y border-dashed border-border py-2.5">
            <Transcript lines={trial.lines} className="mx-auto w-fit" />
          </figcaption>
        )}
      </figure>
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id={`title-${trial.id}`} className="min-w-0 text-[22px] leading-tight font-black [overflow-wrap:anywhere]">
          {trial.title}
        </h2>
        <p className="ml-auto text-xl font-black tabular-nums">{won(trial.price)}</p>
      </div>
      <p className="mt-2 text-base leading-relaxed text-pretty [overflow-wrap:anywhere]">
        {'“'}
        {trial.worry}
        {'”'}
      </p>
      {children}
    </article>
  )
}

export function Tally({ buy, wait, hideRatio }: { buy: number; wait: number; hideRatio?: boolean }) {
  const total = buy + wait
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0)
  const rows = [
    { label: '사도 좋겠어', n: buy, bar: 'bg-primary' },
    { label: '조금 더 고민해 봐', n: wait, bar: 'bg-foreground/70' },
  ]
  return (
    <div role="group" className="flex flex-col gap-2.5" aria-label={`사도 좋겠어 ${buy}표, 조금 더 고민해 봐 ${wait}표`}>
      {rows.map((r) => (
        <div key={r.label} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-bold">{r.label}</span>
            <span className="font-black tabular-nums">
              {r.n}표{!hideRatio && <span className="ml-2 font-medium text-muted-foreground">{pct(r.n)}%</span>}
            </span>
          </div>
          {!hideRatio && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className={cn('h-full transition-[width] duration-300', r.bar)} style={{ width: `${pct(r.n)}%` }} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

const VOTES: { v: Vote; label: string }[] = [
  { v: 'buy', label: '사도 좋겠어' },
  { v: 'wait', label: '조금 더 고민해 봐' },
]

export function VoteButtons({
  value,
  onVote,
  label = '배심원 투표',
}: {
  value: Vote | null
  onVote: (v: Vote) => void
  label?: string
}) {
  return (
    <div className="grid grid-cols-1 gap-2 min-[350px]:grid-cols-2" role="group" aria-label={label}>
      {VOTES.map((o) => {
        const active = value === o.v
        return (
          <button
            key={o.v}
            type="button"
            aria-pressed={active}
            onClick={() => onVote(o.v)}
            className={cn(
              'min-h-12 rounded-xl border px-1 text-[15px] min-[380px]:text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              active
                ? 'border-primary bg-primary text-primary-foreground underline underline-offset-4'
                : 'border-primary bg-card text-primary hover:bg-muted',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function VotePanel({ trial }: { trial: Trial }) {
  const { data, update } = useMul()
  const [quip, setQuip] = useState(false)
  const counts = voteCounts(trial)

  function vote(v: Vote) {
    if (trial.decision || trial.myVote === v) return
    const next = voteCounts({ ...trial, myVote: v })
    const showQuip = !data.tieQuipShown && counts.buy !== counts.wait && next.buy === next.wait
    if (!update((d) => ({ ...voteTrial(d, trial.id, v), tieQuipShown: d.tieQuipShown || showQuip }))) return
    setQuip(showQuip)
  }

  return (
    <div className="mt-5 flex flex-col gap-4 [@media(max-height:820px)]:mt-4">
      <VoteButtons value={trial.myVote} onVote={vote} />
      <p role="status" className="sr-only">
        {trial.myVote && `사도 좋겠어 ${counts.buy}표, 조금 더 고민해 봐 ${counts.wait}표`}
      </p>
      {trial.myVote && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold text-primary">
            ✓ 내 표 · {trial.myVote === 'buy' ? '사도 좋겠어' : '조금 더 고민해 봐'}
          </p>
          {trial.isExample && (
            <p className="text-xs text-muted-foreground">예시 찬성 {trial.baseBuy}표 · 보류 {trial.baseWait}표에 내 한 표를 더했어요.</p>
          )}
          <Tally buy={counts.buy} wait={counts.wait} />
        </div>
      )}
      <p role="status" className="empty:hidden">
        {quip && <span className="font-hand text-2xl">{'“제가 와서 더 어려워졌네요.”'}</span>}
      </p>
    </div>
  )
}

export function CommentList({ trial, highlightFirst }: { trial: Trial; highlightFirst?: boolean }) {
  return (
    <ol className="flex flex-col">
      {trial.comments.map((c, i) => (
        <li key={c.id} className="flex flex-col gap-1 border-b border-dashed border-border py-3.5 last:border-b-0">
          <span className={cn('text-xs font-bold', c.mine ? 'text-primary' : 'text-muted-foreground')}>
            {c.mine ? '나' : `예시 · ${c.author}`}
            {c.mine && c.createdAt !== undefined && (
              <time className="ml-2 font-normal text-muted-foreground" dateTime={new Date(c.createdAt).toISOString()}>
                {new Date(c.createdAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}
              </time>
            )}
          </span>
          <p
            className={cn(
              'leading-relaxed [overflow-wrap:anywhere]',
              highlightFirst && i === 0 ? 'text-lg font-black' : 'text-[15px]',
            )}
          >
            {c.text}
          </p>
        </li>
      ))}
    </ol>
  )
}

export function CommentForm({ trialId }: { trialId: string }) {
  const { update } = useMul()
  const [text, setText] = useDraftText(`comment:${trialId}`)
  const [error, setError] = useState('')

  const shownError = text.trim() ? '' : error

  function submit() {
    const value = text.trim()
    if (!value) {
      setError('의견을 한 글자 이상 적어 주세요.')
      return
    }
    if (!update((d) => addComment(d, trialId, value))) return
    setText('')
    setError('')
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    submit()
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`comment-${trialId}`} className="text-sm font-bold">
        내 의견 달기
      </label>
      <div className="flex items-end gap-2">
        <input
          id={`comment-${trialId}`}
          value={text}
          maxLength={120}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="예: 매장에서 한 번 써 보고 정해요"
          aria-invalid={!!shownError}
          aria-describedby={shownError ? `comment-${trialId}-error` : undefined}
          className={inputClass}
        />
        <PaperButton variant="outline" onClick={submit} className="shrink-0">
          남기기
        </PaperButton>
      </div>
      {shownError && (
        <p id={`comment-${trialId}-error`} role="alert" className="text-sm font-bold text-accent">
          {shownError}
        </p>
      )}
    </div>
  )
}
