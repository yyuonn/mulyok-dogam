'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { checkMessage, MESSAGE_LIMIT, type Entry } from '@/lib/guestbook/rules'
import { Field, PageTitle, PaperButton, textareaClass } from '../primitives'

export function GuestbookScreen() {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [sending, setSending] = useState(false)
  const busy = useRef(false)
  const input = useRef<HTMLTextAreaElement>(null)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const res = await fetch('/api/guestbook', { cache: 'no-store' })
      if (!res.ok) throw Error()
      setEntries((await res.json()).entries)
    } catch {
      setFailed(true)
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy.current) return
    setSaved(false)
    const checked = checkMessage(text)
    if ('error' in checked) {
      setError(checked.error)
      input.current?.focus()
      return
    }
    setError('')
    busy.current = true
    setSending(true)
    try {
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message: checked.message }),
      })
      if (res.status === 201) {
        const { entry } = (await res.json()) as { entry: Entry }
        setEntries((list) => [entry, ...(list ?? []).filter((x) => x.id !== entry.id)])
        setText('')
        setSaved(true)
        if (failed) void load()
      } else {
        setError(
          res.status === 429
            ? '방금 글이 올라왔어요. 잠시 뒤에 다시 남겨 주세요.'
            : '남기지 못했어요. 쓴 글은 그대로 있으니 잠시 뒤에 다시 눌러 주세요.',
        )
      }
    } catch {
      setError('남기지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.')
    } finally {
      busy.current = false
      setSending(false)
    }
  }

  const length = [...text].length
  return (
    <div className="flex flex-col gap-5 break-keep">
      <PageTitle sub="이름 없이 한마디 남겨 주세요. 모두에게 공개되고, 남긴 뒤에는 직접 고치거나 지울 수 없어요.">
        다녀간 사람들의 한마디
      </PageTitle>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <Field id="guestbook-message" label="남길 말" error={error} hint={`${length}/${MESSAGE_LIMIT}자 · 연락처, 이름, 링크는 쓸 수 없어요.`}>
          <textarea
            ref={input}
            id="guestbook-message"
            rows={3}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setError('')
              setSaved(false)
            }}
            aria-invalid={!!error}
            aria-describedby={error ? 'guestbook-message-error' : 'guestbook-message-hint'}
            className={textareaClass}
          />
        </Field>
        <PaperButton type="submit" block disabled={sending}>
          {sending ? '남기는 중' : '익명으로 남기기'}
        </PaperButton>
        <p role="status" className="text-sm font-bold text-primary empty:hidden">
          {saved && '방명록에 남겼어요.'}
        </p>
      </form>

      <section aria-labelledby="guestbook-list" className="flex flex-col gap-2">
        <h3 id="guestbook-list" className="text-xl font-black">
          최근 글
        </h3>
        {failed ? (
          <div className="flex flex-col items-start rounded-2xl bg-muted px-4 py-3">
            <p role="alert" className="text-[15px]">
              방명록을 불러오지 못했어요.
            </p>
            <PaperButton variant="quiet" onClick={() => void load()}>
              다시 불러오기
            </PaperButton>
          </div>
        ) : !entries ? (
          <p className="text-[15px] text-muted-foreground">불러오는 중이에요.</p>
        ) : !entries.length ? (
          <p className="text-[15px] text-muted-foreground">아직 글이 없어요. 첫 글을 남겨 보세요.</p>
        ) : null}
        {!!entries?.length && (
          <ul className="divide-y divide-border border-y border-border">
            {entries.map((x) => (
              <li key={x.id} className="flex flex-col gap-1 py-3">
                <p className="text-base leading-relaxed wrap-anywhere">{x.message}</p>
                <p className="text-sm tabular-nums text-muted-foreground">
                  익명 ·{' '}
                  <time dateTime={x.createdAt}>
                    {new Date(x.createdAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}
                  </time>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
