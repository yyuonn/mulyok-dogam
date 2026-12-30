'use client'

import { useRef, useState } from 'react'
import { DraftBar, useDraft, useKeepDraft } from '../draft'
import { editTrial, hideContext, keepsEvidence, postTrial } from '@/lib/mul/actions'
import { publicEvidence, submitEvidence, validEvidence } from '@/lib/ai/prepare'
import { formatDate, parsePrice, uid, won } from '@/lib/mul/format'
import { CATEGORIES } from '@/lib/mul/sample-data'
import { memoFor, type Memo } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import type { Category, TrialContext, Visibility, Evidence } from '@/lib/mul/types'
import { EvidencePicker } from '../evidence-picker'
import { ItemArt } from '../item-art'
import { ChoiceGroup, Field, PaperButton, Switch, inputClass, textareaClass } from '../primitives'

type ContextKey = keyof TrialContext

const CONTEXT_FIELDS: { key: ContextKey; label: string; placeholder: string; money?: boolean }[] = [
  { key: 'money', label: '지금 쓸 수 있는 돈', placeholder: '150000', money: true },
  { key: 'income', label: '월 용돈·소득', placeholder: '400000', money: true },
  { key: 'spending', label: '이번 달 지출 내역', placeholder: '교재 32,000원, 동아리 회비 20,000원' },
  { key: 'emotion', label: '지금 감정', placeholder: '시험 끝나서 들떠 있어요' },
]

const VIS_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'public', label: '전체 공개' },
  { value: 'friends', label: '친구와 지인' },
  { value: 'private', label: '비공개' },
]

const emptyContext = (): TrialContext => ({
  money: { value: '', show: false },
  income: { value: '', show: false },
  spending: { value: '', show: false },
  emotion: { value: '', show: false },
})

export function NewTrialScreen({ editId }: { editId?: string }) {
  const [round, setRound] = useState(0)
  return <TrialForm key={round} editId={editId} onReset={() => setRound((n) => n + 1)} />
}

function TrialForm({ editId, onReset }: { editId?: string; onReset: () => void }) {
  const { data, update, replace, back } = useMul()
  const source = data.trials.find((t) => t.id === editId && t.owner === 'me' && !t.isExample)
  const linked = source && data.diaries.find((d) => d.trialId === source.id)
  const draft = useDraft(
    `trial:${editId ?? 'new'}`,
    () => ({
      title: source?.title ?? '',
      price: source ? String(source.price) : '',
      category: (source?.category ?? '') as Category | '',
      worry: source?.worry ?? '',
      context: source?.context ?? emptyContext(),
      visibility: source?.visibility ?? ('friends' as Visibility),
      picked: [] as Evidence[],
    }),
    !editId,
  )
  const [title, setTitle] = useState(draft.values.title)
  const [price, setPrice] = useState(draft.values.price)
  const [category, setCategory] = useState(draft.values.category)
  const [worry, setWorry] = useState(draft.values.worry)
  const [context, setContext] = useState<TrialContext>(draft.values.context)
  const [visibility, setVisibility] = useState(draft.values.visibility)
  // Chosen while writing a new trial. A saved trial manages its evidence on its own page.
  const [picked, setPicked] = useState(draft.values.picked)
  const { dirty, failed, clear } = useKeepDraft(draft, { title, price, category, worry, context, visibility, picked })
  const [submitted, setSubmitted] = useState<Record<string, string>>({})

  const preview = useRef<HTMLDialogElement>(null)
  if (editId && !source) return <p>수정할 재판을 찾을 수 없어요.</p>
  const isPrivate = visibility === 'private'
  const memo = memoFor(data, category)

  const setField = (key: ContextKey, patch: Partial<TrialContext[ContextKey]>) =>
    setContext((c) => ({ ...c, [key]: { ...c[key], ...patch } }))

  const chosen = validEvidence(data, picked)
  const evidence = !source
    ? isPrivate
      ? []
      : chosen
    : category && keepsEvidence(source, { title: title.trim(), category, worry: worry.trim(), visibility })
      ? publicEvidence(data, source)
      : []
  const card = (
    <FriendPreview
      title={title.trim()}
      price={parsePrice(price)}
      category={category}
      worry={worry.trim()}
      context={context}
      evidence={evidence}
      visibility={visibility}
    />
  )

  function focusField(id: string) {
    const field = document.getElementById(id)
    field?.focus({ preventScroll: true })
    field?.scrollIntoView({ block: 'center' })
  }

  function check() {
    const e: Record<string, string> = {}
    const parsed = parsePrice(price)
    if (!title.trim()) e.title = '상품명을 적어 주세요. 공백만으로는 올릴 수 없어요.'
    if (parsed === null) e.price = '가격은 1원 이상의 정수로 적어 주세요.'
    if (!category) e.category = '분야를 골라 주세요.'
    if (!worry.trim()) e.worry = '고민을 한 줄 적어 주세요. 공백만으로는 올릴 수 없어요.'
    return e
  }

  // Only what the last submit flagged is shown, and only while it is still wrong.
  const now = check()
  const errors = Object.fromEntries(Object.keys(submitted).filter((k) => now[k]).map((k) => [k, now[k]]))

  function submit() {
    const parsed = parsePrice(price)
    const e = check()
    setSubmitted(e)
    const first = Object.keys(e)[0]
    if (first) {
      focusField(`nt-${first}`)
      return
    }
    const input = {
      title: title.trim(),
      price: parsed as number,
      category: category as Category,
      worry: worry.trim(),
      visibility,
      context,
    }
    if (source) {
      if (!update((d) => editTrial(d, source.id, input))) return
      clear()
      back()
      return
    }
    const id = uid('t')
    if (!update((d) => evidence.reduce((all, item) => submitEvidence(all, id, item), postTrial(d, id, input)))) return
    clear()
    replace({ name: 'trial', id })
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1">
        {source ? (
          <p className="font-mono text-xs tracking-wider text-accent">사건 제{source.caseNo}호</p>
        ) : (
          <p className="text-xs font-bold text-muted-foreground">사건 접수 신청서</p>
        )}
        <h2 className="text-2xl font-black">{source ? '고민을 고쳐 써요' : '무엇을 살까 말까 하나요?'}</h2>
        {linked && (
          <p className="text-sm text-muted-foreground">
            {linked.draft
              ? '미완성 초안에도 수정한 상품명, 가격, 분야와 고민이 반영돼요.'
              : '이미 저장한 일기는 그대로 남아요.'}
          </p>
        )}
      </div>

      {!!source?.evidence?.length && !evidence.length && (
        <p role="status" className="text-sm text-accent">
          상품, 분야, 고민 또는 공개 범위를 바꾸면 저장할 때 제출한 증거가 철회돼요.
        </p>
      )}
      <section aria-label="사건 개요" className="flex flex-col gap-5">
        <Field id="nt-title" label="상품명" error={errors.title}>
          <input
            id="nt-title"
            value={title}
            maxLength={40}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 백팩"
            aria-invalid={!!errors.title}
            aria-describedby={errors.title ? 'nt-title-error' : undefined}
            className={inputClass}
          />
        </Field>

        <Field id="nt-price" label="가격" error={errors.price}>
          <div className="flex items-end gap-2">
            <input
              id="nt-price"
              value={price}
              inputMode="numeric"
              onChange={(e) => setPrice(e.target.value)}
              placeholder="59000"
              aria-invalid={!!errors.price}
              aria-describedby={errors.price ? 'nt-price-error' : undefined}
              className={`${inputClass} tabular-nums`}
            />
            <span className="pb-3 font-bold">원</span>
          </div>
        </Field>

        <div id="nt-category" tabIndex={-1} className="outline-none">
          <ChoiceGroup<Category>
            legend="분야"
            name="nt-cat"
            value={category}
            onChange={setCategory}
            error={errors.category}
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
        </div>

        {memo && <PrivateMemo memo={memo} />}

        <Field id="nt-worry" label="고민 한 줄" error={errors.worry}>
          <textarea
            id="nt-worry"
            value={worry}
            maxLength={200}
            onChange={(e) => setWorry(e.target.value)}
            placeholder="예: 매일 메는 가방인데 이번엔 제대로 고르고 싶어."
            aria-invalid={!!errors.worry}
            aria-describedby={errors.worry ? 'nt-worry-error' : undefined}
            className={textareaClass}
          />
        </Field>
      </section>

      <section aria-labelledby="nt-vis-h" className="flex flex-col gap-3">
        <h3 id="nt-vis-h" className="sr-only">
          공개 범위
        </h3>
        <ChoiceGroup<Visibility>
          legend="공개 범위"
          name="nt-vis"
          value={visibility}
          onChange={(next) => {
            if (next === 'private') setContext(hideContext)
            setVisibility(next)
          }}
          options={VIS_OPTIONS}
        />
      </section>

      {!source && !isPrivate && (
        <section aria-label="증거">
          <EvidencePicker
            heading="h3"
            action={(item) => {
              const on = chosen.some((e) => e.diaryId === item.diaryId && e.excerpt === item.excerpt)
              // One line per diary, so another line of the same diary takes its place.
              const rest = chosen.filter((e) => e.diaryId !== item.diaryId)
              if (!on && rest.length >= 3)
                return <p className="text-sm">증거는 3개까지 붙일 수 있어요. 하나를 빼고 다시 골라 주세요.</p>
              return (
                <PaperButton
                  block
                  variant={on ? 'primary' : 'outline'}
                  aria-pressed={on}
                  onClick={() => setPicked(on ? rest : [...rest, item])}
                >
                  {on ? '✓ 붙였어요 · 누르면 빼요' : '증거로 붙이기'}
                </PaperButton>
              )
            }}
          />
          {chosen.length > 0 && (
            <p role="status" className="mt-3 text-sm font-bold">
              증거 {chosen.length}개를 붙였어요. 아래 공개 카드 미리보기에서 볼 수 있어요.
            </p>
          )}
        </section>
      )}

      <section aria-labelledby="nt-ctx-h" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 id="nt-ctx-h" className="text-xl font-black">
            더 알려 주고 싶은 것{' '}
            <span className="text-sm font-normal text-muted-foreground">(모두 선택)</span>
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {isPrivate
              ? '비공개 고민은 아무에게도 보이지 않아서, 보여 주기 스위치가 잠겨 있어요.'
              : '스위치를 켠 항목만 공개 카드에 표시돼요.'}
          </p>
        </div>
        {CONTEXT_FIELDS.map((f) => (
          <div key={f.key} className="flex flex-col gap-1 border-b border-dashed border-border pb-3">
            <Field id={`nt-ctx-${f.key}`} label={f.label} optional>
              {f.key === 'spending' ? (
                <textarea
                  id={`nt-ctx-${f.key}`}
                  value={context[f.key].value}
                  maxLength={200}
                  onChange={(e) => setField(f.key, { value: e.target.value })}
                  placeholder={f.placeholder}
                  className={`${textareaClass} min-h-20`}
                />
              ) : (
                <input
                  id={`nt-ctx-${f.key}`}
                  value={context[f.key].value}
                  maxLength={40}
                  inputMode={f.money ? 'numeric' : undefined}
                  onChange={(e) => setField(f.key, { value: e.target.value })}
                  placeholder={f.placeholder}
                  className={inputClass}
                />
              )}
            </Field>
            <Switch
              id={`nt-show-${f.key}`}
              label={`${f.label} 공개 카드에 표시`}
              checked={!isPrivate && context[f.key].show}
              disabled={isPrivate}
              onChange={(v) => setField(f.key, { show: v })}
            />
          </div>
        ))}
      </section>

      {!isPrivate && (
        <section aria-labelledby="nt-prev-h" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 id="nt-prev-h" className="text-xl font-black">
              공개 카드 미리보기
            </h3>
            <PaperButton variant="quiet" onClick={() => focusField('nt-title')}>
              수정
            </PaperButton>
          </div>
          <div data-testid="friend-preview">{card}</div>
          <PaperButton block variant="outline" onClick={() => preview.current?.showModal()}>
            친구 화면 열기
          </PaperButton>
          <dialog
            ref={preview}
            aria-label="친구 화면"
            className="fixed inset-0 m-auto max-h-dvh w-full max-w-[430px] overflow-y-auto bg-background p-5 text-foreground backdrop:bg-background"
          >
            {card}
            <PaperButton block className="mt-4" onClick={() => preview.current?.close()}>
              닫기
            </PaperButton>
          </dialog>
        </section>
      )}

      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed text-muted-foreground">
          저장하면 이 브라우저에만 남아요. 체험판이라 다른 사람에게 자동으로 공유되지 않아요.
        </p>
        <PaperButton block onClick={submit}>
          {source ? '수정 저장하기' : isPrivate ? '혼자 판결하기' : '재판 올리기'}
        </PaperButton>
        {dirty && (
          <DraftBar
            failed={failed}
            onReset={() => {
              clear()
              onReset()
            }}
          />
        )}
      </div>
    </div>
  )
}

function PrivateMemo({ memo }: { memo: NonNullable<Memo> }) {
  if (memo.kind === 'criterion') {
    return (
      <aside
        aria-label="나만 보는 메모"
        className="animate-shelf relative -rotate-1 rounded-2xl border border-border bg-muted px-4 pt-6 pb-4"
      >
        <span
          aria-hidden="true"
          className="absolute -top-2 left-1/2 h-4 w-20 -translate-x-1/2 bg-border/70"
        />
        <p className="text-xs font-bold text-muted-foreground">
          나만 보는 메모 · 친구 화면에는 나오지 않아요
        </p>
        {memo.zipper && (
          <div className="mt-3 flex flex-col items-start gap-2">
            <ItemArt kind="zipper" className="h-20" />
            <p className="rounded-xl bg-card px-3 py-2 text-[15px] leading-relaxed">
              <span className="mr-1.5 text-xs font-bold text-muted-foreground">지퍼</span>
              다시 뵙네요. 지난번에 안 잠겼던 그 지퍼입니다.
            </p>
          </div>
        )}
        <p className="mt-3 font-hand text-[28px] leading-snug">{memo.criterion.text}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          {memo.source ? `출처 · ${memo.source.title} 일기 · ${formatDate(memo.source.date)}` : '출처 삭제됨'}{' '}
          · {memo.criterion.category}
        </p>
      </aside>
    )
  }
  return (
    <aside
      aria-label="나만 보는 메모"
      className="animate-shelf -rotate-1 rounded-2xl border border-border bg-muted px-4 py-4"
    >
      <p className="text-xs font-bold text-muted-foreground">나만 보는 메모 · {memo.label}</p>
      <p className="mt-1 font-hand text-2xl leading-snug">{memo.text}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {memo.source.title} · {formatDate(memo.date)}
      </p>
    </aside>
  )
}

export function FriendPreview({
  title,
  price,
  category,
  worry,
  context,
  evidence,
  visibility,
}: {
  title: string
  price: number | null
  category: Category | ''
  worry: string
  context?: TrialContext
  evidence: Pick<Evidence, 'title' | 'excerpt'>[]
  visibility: Visibility
}) {
  if (visibility === 'private') return null
  const items = CONTEXT_FIELDS.flatMap((f) => {
    const field = context?.[f.key]
    if (!field?.show || !field.value.trim()) return []
    const value = field.value.trim()
    const price = f.money ? parsePrice(value) : null
    return [{ label: f.label, value: price !== null ? won(price) : value }]
  })
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-primary bg-card p-4 [overflow-wrap:anywhere]">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-muted-foreground">
          미리보기 · {visibility === 'public' ? '전체 공개' : '친구와 지인'}
        </span>
        {category && <span className="text-muted-foreground">{category}</span>}
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-lg leading-tight font-black">{title || '상품명'}</p>
        <p className="ml-auto font-black tabular-nums">{price ? won(price) : '0원'}</p>
      </div>
      <p className="text-[15px] leading-relaxed text-pretty">
        {worry ? `“${worry}”` : '고민 한 줄이 여기에 보여요.'}
      </p>
      {evidence.map(({ title, excerpt }, i) => (
        <figure key={i} className="border-t border-dashed border-border pt-3">
          <figcaption className="text-sm font-bold">제출한 증거 · {title}</figcaption>
          <blockquote className="mt-1 whitespace-pre-wrap">“{excerpt}”</blockquote>
        </figure>
      ))}
      {items.length > 0 && (
        <dl className="flex flex-col gap-1 border-t border-border pt-2 text-sm">
          {items.map((i) => (
            <div key={i.label} className="flex justify-between gap-3">
              <dt className="shrink-0 text-muted-foreground">{i.label}</dt>
              <dd className="text-right font-bold">{i.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
