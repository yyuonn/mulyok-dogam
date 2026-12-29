'use client'

import { useState } from 'react'
import { saveDiary } from '@/lib/mul/actions'
import { formatDate, parsePrice, todayISO, uid, won } from '@/lib/mul/format'
import { CATEGORIES, FEELINGS } from '@/lib/mul/sample-data'
import { useMul } from '@/lib/mul/store'
import type { Category, Decision, Diary } from '@/lib/mul/types'
import { ChoiceGroup, Field, PaperButton, PageTitle, inputClass, textareaClass } from '../primitives'
import { DiaryPaper } from './diary-list'

type RatingValue = '1' | '2' | '3' | '4' | '5' | 'later'
type FeelingValue = (typeof FEELINGS)[number] | 'custom'

export function DiaryEditor({ id }: { id?: string }) {
  const { data, update, replace } = useMul()
  const source = id ? data.diaries.find((d) => d.id === id) : undefined
  const locked = !!source?.trialId

  const presetFeeling = source?.feeling && (FEELINGS as readonly string[]).includes(source.feeling)
  const [title, setTitle] = useState(source?.title ?? '')
  const [price, setPrice] = useState(source ? String(source.price) : '')
  const [category, setCategory] = useState<Category | ''>(source?.category ?? '')
  const [date, setDate] = useState(source?.date ?? todayISO())
  const [decision, setDecision] = useState<Decision | ''>(source?.decision ?? '')
  const [worry, setWorry] = useState(source?.worry ?? '')
  const [rating, setRating] = useState<RatingValue | ''>(
    source && source.decision === 'bought' && !source.draft
      ? source.rating === null
        ? 'later'
        : (String(source.rating) as RatingValue)
      : '',
  )
  const [feeling, setFeeling] = useState<FeelingValue | ''>(
    source?.feeling ? (presetFeeling ? (source.feeling as FeelingValue) : 'custom') : '',
  )
  const [customFeeling, setCustomFeeling] = useState(presetFeeling ? '' : (source?.feeling ?? ''))
  const [review, setReview] = useState(source?.review ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const heading = source?.draft ? '초안 이어 쓰기' : source ? '일기 고쳐 쓰기' : '새 일기'

  function save() {
    const e: Record<string, string> = {}
    const parsedPrice = parsePrice(price)
    if (!title.trim()) e.title = '상품명을 적어 주세요.'
    if (parsedPrice === null) e.price = '금액은 1원 이상의 숫자로 적어 주세요.'
    if (!category) e.category = '분야를 골라 주세요.'
    if (!date) e.date = '날짜를 골라 주세요.'
    if (!decision) e.decision = '샀는지 안 샀는지 골라 주세요.'
    if (decision === 'bought' && !rating) e.rating = '만족도를 고르거나 나중에 평가를 눌러 주세요.'
    if (decision === 'skipped' && !feeling) e.feeling = '지금 마음을 하나 골라 주세요.'
    if (decision === 'skipped' && feeling === 'custom' && !customFeeling.trim())
      e.feeling = '직접 쓸 마음을 적어 주세요.'
    setErrors(e)
    const first = Object.keys(e)[0]
    if (first) {
      document.getElementById(`diary-${first}`)?.focus()
      return
    }

    const diary: Diary = {
      id: source?.id ?? uid('d'),
      trialId: source?.trialId ?? null,
      title: title.trim(),
      price: parsedPrice as number,
      category: category as Category,
      date,
      decision: decision as Decision,
      worry: worry.trim(),
      rating: decision === 'bought' && rating && rating !== 'later' ? Number(rating) : null,
      feeling: decision === 'skipped' ? (feeling === 'custom' ? customFeeling.trim() : feeling) : '',
      review: review.trim(),
      retros: source?.retros ?? [],
      draft: false,
      createdAt: source?.createdAt ?? Date.now(),
    }
    update((d) => saveDiary(d, diary))
    replace({ name: 'diaryDetail', id: diary.id })
  }

  return (
    <div className="flex flex-col gap-5">
      <PageTitle
        sub={locked ? '재판 기록에서 가져온 초안이에요. 고민 원문은 고쳐 쓸 수 있어요.' : '재판 없이도 바로 기록할 수 있어요.'}
      >
        {heading}
      </PageTitle>

      <DiaryPaper>
        <div className="flex flex-col gap-6">
          {locked && source ? (
            <dl className="grid grid-cols-[4.5rem_1fr] gap-y-2 border-b border-dashed border-border pb-4 text-[15px]">
              <dt className="text-muted-foreground">상품명</dt>
              <dd className="font-bold">{source.title}</dd>
              <dt className="text-muted-foreground">금액</dt>
              <dd className="font-bold tabular-nums">{won(source.price)}</dd>
              <dt className="text-muted-foreground">분야</dt>
              <dd>{source.category}</dd>
              <dt className="text-muted-foreground">날짜</dt>
              <dd className="font-mono">{formatDate(source.date)}</dd>
              <dt className="text-muted-foreground">선택</dt>
              <dd className="font-bold text-accent">{source.decision === 'bought' ? '샀어요' : '안 샀어요'}</dd>
            </dl>
          ) : (
            <>
              <Field id="diary-title" label="상품명" error={errors.title}>
                <input
                  id="diary-title"
                  value={title}
                  maxLength={40}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="예: 전시 티켓"
                  aria-invalid={!!errors.title}
                  className={inputClass}
                />
              </Field>
              <Field id="diary-price" label="금액" error={errors.price}>
                <div className="flex items-end gap-2">
                  <input
                    id="diary-price"
                    value={price}
                    inputMode="numeric"
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="12000"
                    aria-invalid={!!errors.price}
                    className={`${inputClass} tabular-nums`}
                  />
                  <span className="pb-3 font-bold">원</span>
                </div>
              </Field>
              <div id="diary-category" tabIndex={-1} className="outline-none">
                <ChoiceGroup<Category>
                  legend="분야"
                  name="diary-cat"
                  value={category}
                  onChange={setCategory}
                  error={errors.category}
                  options={CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
              </div>
              <Field id="diary-date" label="날짜" error={errors.date}>
                <input
                  id="diary-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <div id="diary-decision" tabIndex={-1} className="outline-none">
                <ChoiceGroup<Decision>
                  legend="선택"
                  name="diary-dec"
                  value={decision}
                  onChange={setDecision}
                  error={errors.decision}
                  options={[
                    { value: 'bought', label: '샀어요' },
                    { value: 'skipped', label: '안 샀어요' },
                  ]}
                />
              </div>
            </>
          )}

          <Field id="diary-worry" label="처음 고민" optional={!locked}>
            <textarea
              id="diary-worry"
              value={worry}
              maxLength={300}
              onChange={(e) => setWorry(e.target.value)}
              placeholder="살까 말까 했던 이유를 적어 두면 다음에 도움이 돼요."
              className={textareaClass}
            />
          </Field>

          {decision === 'bought' && (
            <>
              <div id="diary-rating" tabIndex={-1} className="outline-none">
                <ChoiceGroup<RatingValue>
                  legend="만족도"
                  name="diary-rate"
                  value={rating}
                  onChange={setRating}
                  error={errors.rating}
                  options={[
                    { value: '1', label: '1점' },
                    { value: '2', label: '2점' },
                    { value: '3', label: '3점' },
                    { value: '4', label: '4점' },
                    { value: '5', label: '5점' },
                    { value: 'later', label: '나중에 평가' },
                  ]}
                />
              </div>
              <Field id="diary-review" label="후기" optional>
                <textarea
                  id="diary-review"
                  value={review}
                  maxLength={300}
                  onChange={(e) => setReview(e.target.value)}
                  placeholder="써 보니 어땠어요?"
                  className={textareaClass}
                />
              </Field>
            </>
          )}

          {decision === 'skipped' && (
            <div id="diary-feeling" tabIndex={-1} className="flex flex-col gap-3 outline-none">
              <ChoiceGroup<FeelingValue>
                legend="안 사고 나니 지금 마음은?"
                name="diary-feel"
                value={feeling}
                onChange={setFeeling}
                error={errors.feeling}
                options={[...FEELINGS.map((f) => ({ value: f, label: f })), { value: 'custom', label: '직접 쓰기' }]}
              />
              {feeling === 'custom' && (
                <Field id="diary-custom-feeling" label="내 마음 직접 쓰기">
                  <input
                    id="diary-custom-feeling"
                    value={customFeeling}
                    maxLength={40}
                    onChange={(e) => setCustomFeeling(e.target.value)}
                    className={inputClass}
                  />
                </Field>
              )}
            </div>
          )}
        </div>
      </DiaryPaper>

      <PaperButton block onClick={save}>
        일기 저장하기
      </PaperButton>
    </div>
  )
}
