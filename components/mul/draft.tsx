'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { changedFields, readDraft, writeDraft } from '@/lib/mul/drafts'
import { uid } from '@/lib/mul/format'
import { PaperButton } from './primitives'

// Reads what was being written when the form opens. Pass the current values to useKeepDraft on every render.
export function useDraft<T extends object>(key: string, initial: () => T, fresh: boolean) {
  const [draft] = useState(() => {
    const base = initial()
    const { values, id } = readDraft(window.localStorage, key, base, fresh)
    return { key, base, values, id: id ?? uid('d') }
  })
  return draft
}

export function useKeepDraft<T extends object>(draft: { key: string; base: T; id: string }, values: T) {
  const finished = useRef(false)
  const [failed, setFailed] = useState(false)
  const encoded = JSON.stringify(values)
  useEffect(() => {
    if (!finished.current) setFailed(!writeDraft(window.localStorage, draft.key, draft.base, values, draft.id))
    // The encoded values stand in for the object, which is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encoded, draft])
  const clear = useCallback(() => {
    finished.current = true
    writeDraft(window.localStorage, draft.key, {}, {})
  }, [draft])
  return { dirty: Object.keys(changedFields(draft.base as never, values as never)).length > 0, failed, clear }
}

// One text box. Erasing or sending the text removes the draft.
export function useDraftText(key: string) {
  const read = (k: string) => ({ key: k, text: readDraft(window.localStorage, k, { text: '' }, true).values.text })
  const [state, setState] = useState(() => read(key))
  let current = state
  if (state.key !== key) {
    current = read(key)
    setState(current)
  }
  const set = useCallback(
    (text: string) => {
      writeDraft(window.localStorage, key, { text: '' }, { text })
      setState({ key, text })
    },
    [key],
  )
  return [current.text, set] as const
}

export function DraftBar({ failed, onReset }: { failed: boolean; onReset: () => void }) {
  const [asking, setAsking] = useState(false)
  if (asking)
    return (
      <div role="group" aria-label="초기화 확인" className="flex flex-col gap-3 rounded-2xl bg-muted px-4 py-3 break-keep">
        <p role="status" className="font-bold">쓴 내용을 모두 지울까요? 되돌릴 수 없어요.</p>
        <div className="grid grid-cols-2 gap-2">
          <PaperButton autoFocus variant="outline" onClick={() => setAsking(false)}>
            계속 쓰기
          </PaperButton>
          <PaperButton
            onClick={() => {
              onReset()
              // The emptied form replaces this one, so start again from its top.
              requestAnimationFrame(() => {
                document.getElementById('screen-title')?.focus({ preventScroll: true })
                window.scrollTo(0, 0)
              })
            }}
          >
            모두 지우기
          </PaperButton>
        </div>
      </div>
    )
  return (
    <div className="flex items-center justify-between gap-3 break-keep">
      <p className="text-sm text-muted-foreground">
        {failed
          ? '쓰던 내용을 자동으로 남기지 못했어요. 화면을 옮기기 전에 저장해 주세요.'
          : '다른 화면에 다녀와도 쓰던 내용이 남아 있어요.'}
      </p>
      <PaperButton variant="quiet" className="shrink-0" onClick={() => setAsking(true)}>
        초기화
      </PaperButton>
    </div>
  )
}
