'use client'

import { useState } from 'react'
import { postTrial } from '@/lib/mul/actions'
import { formatDate, parsePrice, uid, won } from '@/lib/mul/format'
import { CATEGORIES } from '@/lib/mul/sample-data'
import { memoFor, type Memo } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import type { Category, TrialContext, Visibility } from '@/lib/mul/types'
import { AsciiArt, ChoiceGroup, Field, PaperButton, Switch, inputClass, textareaClass } from '../primitives'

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

export function NewTrialScreen() {
  const { data, update, replace } = useMul()
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState<Category | ''>('')
  const [worry, setWorry] = useState('')
  const [context, setContext] = useState<TrialContext>(emptyContext)
  const [visibility, setVisibility] = useState<Visibility>('friends')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const isPrivate = visibility === 'private'
  const memo = memoFor(data, category)

  const setField = (key: ContextKey, patch: Partial<TrialContext[ContextKey]>) =>
    setContext((c) => ({ ...c, [key]: { ...c[key], ...patch } }))

  const displayValue = (key: ContextKey) => {
    const f = CONTEXT_FIELDS.find((x) => x.key === key)
    const v = context[key].value.trim()
    const n = f?.money ? parsePrice(v) : null
    return n !== null ? won(n) : v
  }

  const shared = CONTEXT_FIELDS.filter((f) => context[f.key].show && context[f.key].value.trim())

  function submit() {
    const e: Record<string, string> = {}
    const parsed = parsePrice(price)
    if (!title.trim()) e.title = '상품명을 적어 주세요. 공백만으로는 올릴 수 없어요.'
    if (parsed === null) e.price = '가격은 1원 이상의 정수로 적어 주세요.'
    if (!category) e.category = '분야를 골라 주세요.'
    if (!worry.trim()) e.worry = '고민을 한 줄 적어 주세요. 공백만으로는 올릴 수 없어요.'
    setErrors(e)
    const first = Object.keys(e)[0]
    if (first) {
      document.getElementById(`nt-${first}`)?.focus()
      return
    }
    const finalContext: TrialContext = isPrivate
      ? {
          money: { ...context.money, show: false },
          income: { ...context.income, show: false },
          spending: { ...context.spending, show: false },
          emotion: { ...context.emotion, show: false },
        }
      : context
    const id = uid('t')
    update((d) =>
      postTrial(d, id, {
        title: title.trim(),
        price: parsed as number,
        category: category as Category,
        worry: worry.trim(),
        visibility,
        context: finalContext,
      }),
    )
    replace({ name: 'trial', id })
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1">
        <p className="font-mono text-xs tracking-wider text-accent">사건 접수 신청서</p>
        <h2 className="text-2xl font-black">무엇을 살까 말까 하나요?</h2>
      </div>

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
          onChange={setVisibility}
          options={VIS_OPTIONS}
        />
      </section>

      <section aria-labelledby="nt-ctx-h" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 id="nt-ctx-h" className="text-lg font-black">
            더 알려 주고 싶은 것 <span className="text-sm font-normal text-muted-foreground">(모두 선택)</span>
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {isPrivate
              ? '비공개 고민은 아무에게도 보이지 않아서, 보여 주기 스위치가 잠겨 있어요.'
              : '적어도 스위치를 켜기 전에는 친구에게 보이지 않아요.'}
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
              label={`${f.label} 친구에게 보여 주기`}
              checked={!isPrivate && context[f.key].show}
              disabled={isPrivate}
              onChange={(v) => setField(f.key, { show: v })}
            />
          </div>
        ))}
      </section>

      {!isPrivate && (
        <section aria-labelledby="nt-prev-h" className="flex flex-col gap-2">
          <h3 id="nt-prev-h" className="text-lg font-black">
            친구에게 보일 화면
          </h3>
          <FriendPreview
            title={title.trim()}
            price={parsePrice(price)}
            category={category}
            worry={worry.trim()}
            items={shared.map((f) => ({ label: f.label, value: displayValue(f.key) }))}
            visibility={visibility}
          />
        </section>
      )}

      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed text-muted-foreground">
          저장하면 이 브라우저에만 남아요. 체험판이라 다른 사람에게 자동으로 공유되지 않아요.
        </p>
        <PaperButton block onClick={submit}>
          {isPrivate ? '혼자 판결하기' : '재판 올리기'}
        </PaperButton>
      </div>
    </div>
  )
}

function PrivateMemo({ memo }: { memo: NonNullable<Memo> }) {
  if (memo.kind === 'criterion') {
    return (
      <aside
        aria-label="나만 보는 메모"
        className="animate-shelf relative -rotate-1 border border-border bg-muted px-4 pt-6 pb-4"
      >
        <span aria-hidden="true" className="absolute -top-2 left-1/2 h-4 w-20 -translate-x-1/2 bg-border/70" />
        <p className="text-xs font-bold text-muted-foreground">나만 보는 메모 · 친구 화면에는 나오지 않아요</p>
        {memo.zipper && (
          <div className="mt-3 flex flex-col items-start gap-2">
            <AsciiArt art="zipper" size="md" />
            <p className="border border-foreground/60 bg-background px-3 py-2 text-[15px] leading-relaxed">
              <span className="mr-1.5 text-xs font-bold text-muted-foreground">지퍼</span>
              다시 뵙네요. 지난번에 안 잠겼던 그 지퍼입니다.
            </p>
          </div>
        )}
        <p className="mt-3 font-hand text-[28px] leading-snug">{memo.criterion.text}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          출처 · {memo.source ? `${memo.source.title} 일기 · ${formatDate(memo.source.date)}` : '내 기준'} ·{' '}
          {memo.criterion.category}
        </p>
      </aside>
    )
  }
  return (
    <aside aria-label="나만 보는 메모" className="animate-shelf -rotate-1 border border-border bg-muted px-4 py-4">
      <p className="text-xs font-bold text-muted-foreground">나만 보는 메모 · {memo.label}</p>
      <p className="mt-1 font-hand text-2xl leading-snug">{memo.text}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {memo.source.title} · {formatDate(memo.date)}
      </p>
    </aside>
  )
}

function FriendPreview({
  title,
  price,
  category,
  worry,
  items,
  visibility,
}: {
  title: string
  price: number | null
  category: Category | ''
  worry: string
  items: { label: string; value: string }[]
  visibility: Visibility
}) {
  return (
    <div
      data-testid="friend-preview"
      className="flex flex-col gap-3 border-2 border-dashed border-foreground/70 bg-background p-4"
    >
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-muted-foreground">
          미리보기 · {visibility === 'public' ? '전체 공개' : '친구와 지인'}
        </span>
        {category && <span className="text-muted-foreground">{category}</span>}
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-lg leading-tight font-black">{title || '상품명'}</p>
        <p className="shrink-0 font-black tabular-nums">{price ? won(price) : '0원'}</p>
      </div>
      <p className="text-[15px] leading-relaxed text-pretty">{worry ? `“${worry}”` : '고민 한 줄이 여기에 보여요.'}</p>
      {items.length > 0 && (
        <dl className="flex flex-col gap-1 border-t border-border pt-2 text-sm">
          {items.map((i) => (
            <div key={i.label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{i.label}</dt>
              <dd className="text-right font-bold">{i.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="grid grid-cols-2 gap-2" aria-hidden="true">
        <span className="flex min-h-10 items-center justify-center border border-foreground/60 text-sm font-bold">
          사도 좋겠어
        </span>
        <span className="flex min-h-10 items-center justify-center border border-foreground/60 text-sm font-bold">
          조금 더 고민해 봐
        </span>
      </div>
    </div>
  )
}
