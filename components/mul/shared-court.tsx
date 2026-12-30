'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { evidenceKey, evidenceShown, groupEvidence } from '@/lib/ai/prepare'
import { fetchShared, publish, readShared, sendChange, sendVote, unpublish } from '@/lib/court/client'
import { checkShared, type SharedEvidence, type SharedTrial } from '@/lib/court/rules'
import { linkShared, markSharedDecision, markSharedEvidence } from '@/lib/mul/actions'
import { won } from '@/lib/mul/format'
import { itemFor } from '@/lib/mul/items'
import { useMul } from '@/lib/mul/store'
import type { AppData, Trial, Vote } from '@/lib/mul/types'
import { Tally, VoteButtons } from './case-sheet'
import { ItemArt } from './item-art'
import { ExampleTag, PaperButton, Stamp } from './primitives'
import { ReportButton, SharedComments } from './shared-comments'

// Undefined means published before evidence was public, so there is nothing to send.
const evidencePending = (data: AppData, t: Trial) =>
  !!t.sharedId && t.sharedEvidence !== undefined && t.sharedEvidence !== evidenceKey(data, t)

// In the list, longer evidence starts folded so that one trial does not push the others away.
export function EvidenceQuotes({ items, fold }: { items: SharedEvidence[]; fold?: boolean }) {
  const [all, setAll] = useState(!fold)
  const shown = all ? items : items.slice(0, 3)
  return (
    <>
      {groupEvidence(shown).map(({ title, lines }) => (
        <figure key={title} className="mt-1 border-l-2 border-primary pl-3 text-[15px] leading-relaxed wrap-anywhere">
          <figcaption className="text-sm font-bold">증거 · {title} 일기</figcaption>
          {lines.map((line) => (
            <blockquote key={line}>“{line}”</blockquote>
          ))}
        </figure>
      ))}
      {shown.length < items.length && (
        <PaperButton variant="quiet" className="self-start px-0" onClick={() => setAll(true)}>
          증거 {items.length - shown.length}개 더 보기
        </PaperButton>
      )}
    </>
  )
}

// Sends decisions and evidence changed on published trials. A failed send is tried again on the next screen.
export function SharedSync() {
  const { shared, data, update, navKey } = useMul()
  const sending = useRef(false)
  useEffect(() => {
    if (!shared || sending.current) return
    const jobs = data.trials.flatMap((t) => {
      if (!t.sharedId) return []
      const { id, sharedId, decision } = t
      const key = evidenceKey(data, t)
      return [
        // Evidence first: a withdrawn line should disappear as soon as possible.
        ...(evidencePending(data, t)
          ? [{ id, sharedId, change: { evidence: evidenceShown(data, t) }, done: (d: AppData) => markSharedEvidence(d, id, key) }]
          : []),
        ...(decision !== (t.sharedDecision ?? null)
          ? [{ id, sharedId, change: { decision }, done: (d: AppData) => markSharedDecision(d, id, decision) }]
          : []),
      ]
    })
    if (!jobs.length) return
    sending.current = true
    void (async () => {
      const finished: ((d: AppData) => AppData)[] = []
      for (const { id, sharedId, change, done } of jobs) {
        const result = await sendChange(sharedId, change)
        if (result === 'done') finished.push(done)
        else if (result === 'missing') finished.push((d) => linkShared(d, id, null))
      }
      sending.current = false
      if (finished.length) update((d) => finished.reduce((all, step) => step(all), d))
    })()
  }, [shared, data.trials, update, navKey])
  return null
}

export function SharePanel({ trial }: { trial: Trial }) {
  const { shared, data, update } = useMul()
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const busy = useRef(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [votes, setVotes] = useState<SharedTrial | null>(null)
  const { id, sharedId } = trial

  const load = useCallback(async () => {
    if (!shared || !sharedId) return
    const entry = await readShared(sharedId)
    if (entry === 'missing') update((d) => linkShared(d, id, null))
    else setVotes(entry === 'failed' ? null : entry)
  }, [shared, sharedId, id, update])
  useEffect(() => {
    setVotes(null)
    void load()
  }, [load])

  if (!shared || trial.isExample) return null
  if (!trial.sharedId && (trial.visibility === 'private' || trial.decision)) return null

  async function run(work: () => Promise<string>) {
    if (busy.current) return
    busy.current = true
    setSending(true)
    setError('')
    const problem = await work()
    busy.current = false
    setSending(false)
    setError(problem)
    if (!problem) dialog.current?.close()
  }

  const share = () =>
    run(async () => {
      const checked = checkShared({ ...trial, evidence: evidenceShown(data, trial) })
      if ('error' in checked) return checked.error + ' 재판을 수정한 뒤 다시 공개해 주세요.'
      const result = await publish(checked.input)
      if ('error' in result) return result.error
      if (update((d) => linkShared(d, trial.id, result.id, evidenceKey(data, trial)))) return ''
      await unpublish(result.id)
      return '내 기록에 저장하지 못해 공개를 취소했어요. 저장 공간과 다른 탭의 변경을 확인해 주세요.'
    })

  const withdraw = () =>
    run(async () => {
      const result = await unpublish(trial.sharedId!)
      if (result === 'failed') return '공개를 취소하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'
      if (result === 'denied') return '이 브라우저에서 올린 고민인지 확인하지 못했어요.'
      return update((d) => linkShared(d, trial.id, null)) ? '' : '공개는 취소했지만 내 기록을 바꾸지 못했어요. 새로고침해 주세요.'
    })

  const pending = trial.sharedId && trial.decision !== (trial.sharedDecision ?? null)
  return (
    <section className="flex flex-col items-start gap-2 rounded-2xl bg-muted px-4 py-3 break-keep">
      <h2 className="font-black">{trial.sharedId ? '모두에게 공개 중' : '다른 사람에게도 물어볼까요?'}</h2>
      <p className="text-[15px] leading-relaxed">
        {!trial.sharedId
          ? '재판소에 이 고민을 공개해요. 언제든 직접 취소할 수 있어요.'
          : pending
            ? '결정을 아직 공개하지 못했어요. 화면을 옮기면 다시 보내요.'
            : evidencePending(data, trial)
              ? '바뀐 증거를 아직 공개하지 못했어요. 화면을 옮기면 다시 보내요.'
              : '재판소의 다른 사람들도 이 고민을 볼 수 있어요. 내용을 고치려면 공개를 먼저 취소해 주세요.'}
      </p>
      {trial.sharedId && (
        <div className="w-full">
          {votes ? (
            <Tally buy={votes.buy} wait={votes.wait} hideRatio={!(votes.buy + votes.wait)} />
          ) : (
            <p className="text-sm text-muted-foreground">투표 결과를 아직 불러오지 못했어요.</p>
          )}
          <PaperButton variant="quiet" className="px-0" onClick={() => void load()}>
            투표와 의견 새로 보기
          </PaperButton>
          {votes?.hidden && <p className="text-sm font-bold">신고가 쌓여 다른 사람에게는 보이지 않아요. 직접 삭제할 수 있어요.</p>}
          {votes && <SharedComments entry={votes} onClosed={() => void load()} />}
        </div>
      )}
      <PaperButton
        className={trial.sharedId ? 'px-0' : undefined}
        variant={trial.sharedId ? 'quiet' : 'outline'}
        onClick={() => {
          setError('')
          dialog.current?.showModal()
        }}
      >
        {trial.sharedId ? '공개 취소' : '모두에게 공개하기'}
      </PaperButton>
      <dialog
        ref={dialog}
        aria-labelledby={heading}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-[390px] rounded-2xl border border-border bg-card p-5 text-foreground backdrop:bg-black/45"
      >
        <h2 id={heading} className="text-xl font-black">
          {trial.sharedId ? '공개를 취소할까요?' : '모두에게 공개할까요?'}
        </h2>
        <div className="my-4 flex flex-col gap-3 text-[15px] leading-relaxed">
          {trial.sharedId ? (
            <p>재판소에서 이 고민과 받은 투표, 의견이 바로 삭제돼요. 내 재판과 일기는 그대로 남아요.</p>
          ) : (
            <>
              <div className="rounded-xl bg-muted px-3 py-2">
                <p className="font-bold wrap-anywhere">
                  {trial.title} · {won(trial.price)}
                </p>
                <p className="text-sm text-muted-foreground">{trial.category}</p>
                <p className="wrap-anywhere">“{trial.worry}”</p>
                <EvidenceQuotes items={evidenceShown(data, trial)} />
              </div>
              <p>누구나 위 내용과 나중에 내린 결정을 볼 수 있어요. 이름은 ‘익명’으로 나와요.</p>
              <p>내 상황과 기준, 증거로 고르지 않은 일기 내용은 공개되지 않아요.</p>
              <p className="text-sm text-muted-foreground">
                로그인하지 않고 공개하면, 이 브라우저의 데이터를 지운 뒤에는 직접 삭제할 수 없어요.
              </p>
            </>
          )}
          {error && (
            <p role="alert" className="font-bold text-accent">
              {error}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <PaperButton variant="outline" onClick={() => dialog.current?.close()}>
            돌아가기
          </PaperButton>
          <PaperButton disabled={sending} onClick={trial.sharedId ? withdraw : share}>
            {sending ? '처리 중' : trial.sharedId ? '공개 취소하기' : '공개하기'}
          </PaperButton>
        </div>
      </dialog>
    </section>
  )
}

export function SharedList({ view = 'all' }: { view?: 'all' | 'joined' }) {
  const { shared, data, push, stack } = useMul()
  const [entries, setEntries] = useState<SharedTrial[] | null>(null)
  const [failed, setFailed] = useState(false)

  // Kept here because a row moves to the closed list, and starts over, when its trial is decided.
  const [notices, setNotices] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    setFailed(false)
    const list = await fetchShared(view)
    if (list) setEntries(list)
    else setFailed(true)
  }, [view])
  useEffect(() => {
    if (shared) void load()
  }, [shared, load])

  // Coming back here, the saved position could not be reached until the list made the page long enough.
  const [returnTo] = useState(stack[stack.length - 1].scrollY)
  const restored = useRef(false)
  useLayoutEffect(() => {
    if (!entries || restored.current) return
    restored.current = true
    if (window.scrollY < returnTo) window.scrollTo(0, returnTo)
  }, [entries, returnTo])

  if (!shared) return null
  const joined = view === 'joined'
  // The example trials already explain an empty list here.
  if (joined && !failed && !entries?.length) return null
  const open = entries?.filter((x) => !x.decision) ?? []
  const closed = entries?.filter((x) => x.decision) ?? []
  const row = (x: SharedTrial) => (
    <SharedRow
      key={x.id}
      entry={x}
      localId={data.trials.find((t) => t.sharedId === x.id)?.id}
      onOpen={(id) => push({ name: 'trial', id })}
      onRemoved={() => setEntries((list) => list?.filter((y) => y.id !== x.id) ?? null)}
      notice={notices[x.id]}
      setNotice={(text) => setNotices((all) => ({ ...all, [x.id]: text }))}
      onChanged={(next) => setEntries((list) => list?.map((y) => (y.id === next.id ? next : y)) ?? null)}
    />
  )
  return (
    <section aria-labelledby="shared-h" className="mt-6 flex flex-col gap-2 break-keep">
      <h2 id="shared-h" className="text-xl font-black">
        {joined ? '투표한 고민' : '모두의 고민'}
      </h2>
      {failed ? (
        <div className="flex flex-col items-start rounded-2xl bg-muted px-4 py-3">
          <p role="alert" className="text-[15px]">
            다른 사람의 고민을 불러오지 못했어요.
          </p>
          <PaperButton variant="quiet" onClick={() => void load()}>
            다시 불러오기
          </PaperButton>
        </div>
      ) : !entries ? (
        <p className="text-[15px] text-muted-foreground">불러오는 중이에요.</p>
      ) : (
        !open.length &&
        !joined && (
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            지금은 공개된 고민이 없어요. 내 재판에서 첫 고민을 공개해 보세요.
          </p>
        )
      )}
      {open.length > 0 && <ul className="divide-y divide-border border-y border-border">{open.map(row)}</ul>}
      {closed.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-bold text-muted-foreground">결정이 끝난 고민</h3>
          <ul className="divide-y divide-border border-y border-border">{closed.map(row)}</ul>
        </>
      )}
    </section>
  )
}

function SharedRow({
  entry,
  localId,
  onOpen,
  onRemoved,
  onChanged,
  notice,
  setNotice,
}: {
  entry: SharedTrial
  localId?: string
  onOpen: (id: string) => void
  onRemoved: () => void
  onChanged: (next: SharedTrial) => void
  notice?: string
  setNotice: (text: string) => void
}) {
  const voting = useRef(false)
  const [asking, setAsking] = useState(false)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function remove() {
    if (sending) return
    setSending(true)
    setFailed(false)
    const result = await unpublish(entry.id)
    setSending(false)
    if (result === 'done') onRemoved()
    else setFailed(true)
  }

  async function refresh(text: string) {
    const latest = await readShared(entry.id)
    if (typeof latest === 'object') onChanged(latest)
    setNotice(text)
  }

  async function vote(v: Vote) {
    if (voting.current || entry.myVote === v) return
    voting.current = true
    setNotice('')
    const result = await sendVote(entry.id, v)
    if (typeof result === 'object') onChanged(result)
    else if (result === 'missing') setNotice('올린 사람이 삭제한 고민이에요.')
    else if (result === 'closed') await refresh('투표를 받지 않는 고민이에요. 방금 결정이 났을 수 있어요.')
    else setNotice('투표하지 못했어요. 잠시 뒤에 다시 눌러 주세요.')
    voting.current = false
  }

  const showTally = entry.mine || entry.decision || entry.myVote
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
      <ItemArt kind={itemFor(entry.title, entry.category)} className="w-14 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {entry.mine ? <ExampleTag>내 고민</ExampleTag> : <span>익명</span>}
          <time dateTime={entry.createdAt} className="tabular-nums">
            {new Date(entry.createdAt).toLocaleDateString('ko-KR', { dateStyle: 'short' })}
          </time>
          {entry.decision && (
            <span className="ml-auto">
              <Stamp>{entry.decision === 'bought' ? '구매' : '보류'}</Stamp>
            </span>
          )}
        </div>
        <p className="text-lg leading-tight font-black wrap-anywhere">{entry.title}</p>
        <p className="text-sm text-muted-foreground">
          {entry.category} · <span className="tabular-nums">{won(entry.price)}</span>
        </p>
        <p className="text-[15px] leading-relaxed wrap-anywhere">“{entry.worry}”</p>
        <EvidenceQuotes items={entry.evidence} fold />
        {entry.mine &&
          (localId ? (
            <PaperButton variant="quiet" className="self-start" onClick={() => onOpen(localId)}>
              내 재판 열기
            </PaperButton>
          ) : asking ? (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-bold">삭제하면 되돌릴 수 없어요.</p>
              <div className="flex gap-3">
                <PaperButton variant="quiet" onClick={() => setAsking(false)}>
                  취소
                </PaperButton>
                <PaperButton variant="quiet" className="text-accent" disabled={sending} onClick={() => void remove()}>
                  삭제하기
                </PaperButton>
              </div>
              {failed && (
                <p role="alert" className="text-sm font-bold text-accent">
                  삭제하지 못했어요. 잠시 뒤에 다시 눌러 주세요.
                </p>
              )}
            </div>
          ) : (
            <PaperButton variant="quiet" className="self-start text-accent" onClick={() => setAsking(true)}>
              공개한 고민 삭제
            </PaperButton>
          ))}
      </div>
      </div>
      <div className="mt-3 flex flex-col gap-3 empty:hidden">
        {!entry.mine && !entry.decision && (
          <VoteButtons label={`${entry.title} 투표`} value={entry.myVote} onVote={(v) => void vote(v)} />
        )}
        {entry.myVote && (
          <p className="text-sm font-bold text-primary">
            ✓ 내 표 · {entry.myVote === 'buy' ? '사도 좋겠어' : '조금 더 고민해 봐'}
          </p>
        )}
        {showTally && <Tally buy={entry.buy} wait={entry.wait} hideRatio={!(entry.buy + entry.wait)} />}
        {entry.hidden && <p className="text-sm font-bold">신고가 쌓여 다른 사람에게는 보이지 않아요. 직접 삭제할 수 있어요.</p>}
        <p role="status" className="text-sm font-bold empty:hidden">
          {notice}
        </p>
        <SharedComments entry={entry} onClosed={(text) => void refresh(text)} />
        {!entry.mine && <ReportButton trial={entry.id} reported={entry.reported} />}
      </div>
    </li>
  )
}
