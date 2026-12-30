'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useDraftText } from './draft'
import { deleteComment, fetchComments, sendComment, sendReport } from '@/lib/court/client'
import { checkComment, COMMENT_LIMIT, type SharedComment, type SharedTrial } from '@/lib/court/rules'
import { inputClass, PaperButton } from './primitives'

// Asks once before sending, because a report cannot be taken back.
export function ReportButton({ trial, comment, reported }: { trial: string; comment?: string; reported: boolean }) {
  const [step, setStep] = useState<'idle' | 'asking' | 'sending' | 'done'>(reported ? 'done' : 'idle')
  const [error, setError] = useState('')
  const what = comment ? '의견' : '고민'

  async function report() {
    setStep('sending')
    setError('')
    const result = await sendReport(trial, comment ?? null)
    setStep(result === 'done' ? 'done' : 'asking')
    if (result !== 'done')
      setError(result === 'wait' ? '오늘은 더 신고할 수 없어요.' : '신고하지 못했어요. 잠시 뒤에 다시 눌러 주세요.')
  }

  if (step === 'done') return <p role="status" className="py-3 text-sm text-muted-foreground">신고했어요.</p>
  if (step === 'idle')
    return (
      <PaperButton variant="quiet" className="self-start px-0 text-sm" onClick={() => setStep('asking')}>
        {what} 신고
      </PaperButton>
    )
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm">욕설, 광고, 개인정보처럼 불편한 내용인가요? 여러 사람이 신고하면 숨겨져요.</p>
      <div className="flex gap-3">
        <PaperButton variant="quiet" onClick={() => setStep('idle')}>
          취소
        </PaperButton>
        <PaperButton variant="quiet" disabled={step === 'sending'} onClick={() => void report()}>
          신고하기
        </PaperButton>
      </div>
      {error && (
        <p role="alert" className="text-sm font-bold text-accent">
          {error}
        </p>
      )}
    </div>
  )
}

export function SharedComments({
  entry,
  onClosed,
}: {
  entry: SharedTrial
  // Called when the trial stopped taking comments after this screen was loaded.
  onClosed: (notice: string) => void
}) {
  const id = useId()
  const [text, setText] = useDraftText(`shared:${entry.id}`)
  // An unsent comment is shown again when its writer comes back.
  const [open, setOpen] = useState(!!text && !entry.decision)
  const [list, setList] = useState<SharedComment[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [error, setError] = useState('')
  const busy = useRef(false)
  const [sending, setSending] = useState(false)

  const load = useCallback(async () => {
    setFailed(false)
    const comments = await fetchComments(entry.id)
    if (comments) setList(comments)
    else setFailed(true)
  }, [entry.id])
  // A new entry object means the trial was just refreshed, so an open list is refreshed with it.
  useEffect(() => {
    if (open) void load()
  }, [open, entry, load])

  async function submit() {
    if (busy.current) return
    const checked = checkComment(text)
    if ('error' in checked) return setError(checked.error)
    busy.current = true
    setSending(true)
    setError('')
    const result = await sendComment(entry.id, checked.message)
    busy.current = false
    setSending(false)
    if (typeof result === 'object') {
      setText('')
      setList((all) => [result, ...(all ?? []).filter((c) => c.id !== result.id)])
    } else if (result === 'closed') onClosed('의견을 받지 않는 고민이에요. 방금 결정이 났을 수 있어요.')
    else if (result === 'missing') setError('지금은 볼 수 없는 고민이에요.')
    else if (result === 'wait') setError('지금은 의견을 더 남길 수 없어요. 나중에 다시 남겨 주세요.')
    else setError('의견을 남기지 못했어요. 잠시 뒤에 다시 눌러 주세요.')
  }

  const count = list ? list.filter((c) => !c.hidden).length : entry.comments
  return (
    <div className="flex flex-col gap-2">
      <PaperButton variant="quiet" className="self-start px-0" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? '의견 접기' : `의견 ${count}개 ${entry.decision ? '보기' : '보기 · 남기기'}`}
      </PaperButton>
      {open && (
        <>
          {!entry.decision && !entry.hidden && (
            <form
              className="flex flex-col gap-1.5"
              onSubmit={(e) => {
                e.preventDefault()
                void submit()
              }}
            >
              <label htmlFor={id} className="text-sm font-bold">
                의견 남기기
              </label>
              <div className="flex items-end gap-2">
                <input
                  id={id}
                  value={text}
                  maxLength={COMMENT_LIMIT}
                  autoComplete="off"
                  onChange={(e) => {
                    setText(e.target.value)
                    setError('')
                  }}
                  aria-invalid={!!error}
                  aria-describedby={`${id}-help`}
                  className={inputClass}
                />
                <PaperButton type="submit" variant="outline" disabled={sending} className="shrink-0">
                  남기기
                </PaperButton>
              </div>
              <p id={`${id}-help`} className="text-sm text-muted-foreground">
                누구나 볼 수 있고 이름은 ‘익명’으로 나와요.
              </p>
              {error && (
                <p role="alert" className="text-sm font-bold text-accent">
                  {error}
                </p>
              )}
            </form>
          )}
          {failed ? (
            <div className="flex flex-col items-start">
              <p role="alert" className="text-[15px]">
                의견을 불러오지 못했어요.
              </p>
              <PaperButton variant="quiet" className="px-0" onClick={() => void load()}>
                의견 다시 불러오기
              </PaperButton>
            </div>
          ) : !list ? (
            <p className="text-sm text-muted-foreground">불러오는 중이에요.</p>
          ) : !list.length ? (
            <p className="text-sm text-muted-foreground">아직 의견이 없어요.</p>
          ) : (
            <ol aria-label="의견 목록" className="divide-y divide-dashed divide-border">
              {list.map((c) => (
                <CommentRow
                  key={c.id}
                  trial={entry.id}
                  comment={c}
                  onRemoved={() => setList((all) => all?.filter((x) => x.id !== c.id) ?? null)}
                />
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  )
}

function CommentRow({
  trial,
  comment,
  onRemoved,
}: {
  trial: string
  comment: SharedComment
  onRemoved: () => void
}) {
  const [asking, setAsking] = useState(false)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function remove() {
    setSending(true)
    setFailed(false)
    const removed = await deleteComment(trial, comment.id)
    setSending(false)
    if (removed) onRemoved()
    else setFailed(true)
  }

  return (
    <li className="flex flex-col gap-1 py-3">
      <p className="text-xs text-muted-foreground">
        <span className={comment.mine ? 'font-bold text-primary' : 'font-bold'}>{comment.mine ? '내 의견' : '익명'}</span>{' '}
        <time dateTime={comment.createdAt} className="ml-1 tabular-nums">
          {new Date(comment.createdAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}
        </time>
      </p>
      <p className="text-[15px] leading-relaxed wrap-anywhere">{comment.message}</p>
      {comment.hidden && <p className="text-sm font-bold">신고가 쌓여 다른 사람에게는 보이지 않아요.</p>}
      {!comment.mine ? (
        <ReportButton trial={trial} comment={comment.id} reported={comment.reported} />
      ) : asking ? (
        <div className="flex gap-3">
          <PaperButton variant="quiet" onClick={() => setAsking(false)}>
            취소
          </PaperButton>
          <PaperButton variant="quiet" className="text-accent" disabled={sending} onClick={() => void remove()}>
            의견 삭제하기
          </PaperButton>
        </div>
      ) : (
        <PaperButton variant="quiet" className="self-start px-0 text-sm text-accent" onClick={() => setAsking(true)}>
          의견 삭제
        </PaperButton>
      )}
      {failed && (
        <p role="alert" className="text-sm font-bold text-accent">
          의견을 삭제하지 못했어요. 잠시 뒤에 다시 눌러 주세요.
        </p>
      )}
    </li>
  )
}
