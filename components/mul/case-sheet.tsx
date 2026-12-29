'use client'

import { useState, type KeyboardEvent } from 'react'
import { addComment, voteTrial } from '@/lib/mul/actions'
import { won } from '@/lib/mul/format'
import { voteCounts } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import type { Trial, Vote } from '@/lib/mul/types'
import { cn } from '@/lib/utils'
import { AsciiArt, ExampleTag, PaperButton, Transcript, inputClass } from './primitives'

export function CaseSheet({ trial, children }: { trial: Trial; children?: React.ReactNode }) {
  return (
    <article aria-labelledby={`title-${trial.id}`} className="relative flex flex-col">
      <div className="flex items-center justify-between gap-2">
        {trial.isExample ? <ExampleTag /> : <span className="text-xs font-bold text-muted-foreground">내 사건</span>}
        <span className="font-mono text-xs tracking-wider text-accent">사건 제{trial.caseNo}호</span>
      </div>
      <figure className="mt-5 flex flex-col items-center gap-4">
        <AsciiArt art={trial.art} size="lg" />
        {trial.lines.length > 0 && (
          <figcaption className="w-full border-y border-dashed border-border py-2.5">
            <Transcript lines={trial.lines} className="mx-auto w-fit" />
          </figcaption>
        )}
      </figure>
      <div className="mt-4 flex items-baseline justify-between gap-3">
        <h3 id={`title-${trial.id}`} className="text-[22px] leading-tight font-black">
          {trial.title}
        </h3>
        <p className="shrink-0 text-xl font-black tabular-nums">{won(trial.price)}</p>
      </div>
      <p className="mt-2 text-base leading-relaxed text-pretty">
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
    <div className="flex flex-col gap-2.5" aria-label={`사도 좋겠어 ${buy}표, 조금 더 고민해 봐 ${wait}표`}>
      {rows.map((r) => (
        <div key={r.label} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-bold">{r.label}</span>
            <span className="font-black tabular-nums">
              {r.n}표{!hideRatio && <span className="ml-2 font-medium text-muted-foreground">{pct(r.n)}%</span>}
            </span>
          </div>
          {!hideRatio && (
            <div className="h-2 w-full bg-muted" aria-hidden="true">
              <div className={cn('h-full transition-[width] duration-300', r.bar)} style={{ width: `${pct(r.n)}%` }} />
            </div>
          )}
        </div>
      ))}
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
    const showQuip = trial.id === 'headphone' && !data.tieQuipShown && next.buy === next.wait
    update((d) => ({ ...voteTrial(d, trial.id, v), tieQuipShown: d.tieQuipShown || showQuip }))
    if (showQuip) setQuip(true)
  }

  const options: { v: Vote; label: string }[] = [
    { v: 'buy', label: '사도 좋겠어' },
    { v: 'wait', label: '조금 더 고민해 봐' },
  ]

  return (
    <div className="mt-5 flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2" role="group" aria-label="배심원 투표">
        {options.map((o) => {
          const active = trial.myVote === o.v
          return (
            <button
              key={o.v}
              type="button"
              aria-pressed={active}
              onClick={() => vote(o.v)}
              className={cn(
                'min-h-12 border-2 px-3 text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-foreground bg-background text-foreground hover:bg-muted',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
      {trial.myVote && <Tally buy={counts.buy} wait={counts.wait} />}
      <p role="status" className="min-h-0">
        {quip && <span className="font-hand text-2xl text-accent">{'“제가 와서 더 어려워졌네요.”'}</span>}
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
            {c.mine ? '나의 의견' : c.author}
          </span>
          <p
            className={cn(
              'leading-relaxed',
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
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  function submit() {
    const value = text.trim()
    if (!value) {
      setError('의견을 한 글자 이상 적어 주세요.')
      return
    }
    update((d) => addComment(d, trialId, value))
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
          aria-invalid={!!error}
          aria-describedby={error ? `comment-${trialId}-error` : undefined}
          className={inputClass}
        />
        <PaperButton variant="outline" onClick={submit} className="shrink-0">
          남기기
        </PaperButton>
      </div>
      {error && (
        <p id={`comment-${trialId}-error`} role="alert" className="text-sm font-bold text-accent">
          {error}
        </p>
      )}
    </div>
  )
}
