'use client'

import { useState } from 'react'
import type { Sticker, StickerFace } from '@/lib/mul/stickers'
import { DraftBar, useDraft, useKeepDraft } from '../draft'
import { StickerPicker } from '../characters'
import { saveDiary } from '@/lib/mul/actions'
import { formatDate, parsePrice, todayISO, won } from '@/lib/mul/format'
import { CATEGORIES, FEELINGS } from '@/lib/mul/sample-data'
import { WriterPanel } from '../ai-panels'
import { useMul } from '@/lib/mul/store'
import type { Category, Decision, Diary } from '@/lib/mul/types'
import { ChoiceGroup, Field, PaperButton, PageTitle, inputClass, textareaClass } from '../primitives'
import { DeleteRecord } from '../delete-record'
import { DiaryPaper } from './diary-list'

type RatingValue = '1' | '2' | '3' | '4' | '5' | 'later'
type FeelingValue = (typeof FEELINGS)[number] | 'custom'

export function DiaryEditor({ id }: { id?: string }) {
  const [round, setRound] = useState(0)
  return <DiaryForm key={round} id={id} onReset={() => setRound((n) => n + 1)} />
}

function DiaryForm({ id, onReset }: { id?: string; onReset: () => void }) {
  const { data, update, replace, back } = useMul()
  const source = id ? data.diaries.find((d) => d.id === id) : undefined
  const locked = !!source?.draft

  const skippedFeeling = source?.decision === 'skipped' ? source.feeling : ''
  const presetFeeling = (FEELINGS as readonly string[]).includes(skippedFeeling)
  const draft = useDraft(
    `diary:${id ?? 'new'}`,
    () => {
      const latest = data.diaries.filter((d) => d.sticker).sort((a, b) => b.createdAt - a.createdAt)[0]
      return {
        sticker: source?.sticker,
        stickerFace: (source?.sticker ? source.stickerFace : latest?.stickerFace) ?? ('cat' as StickerFace),
        body: source?.body ?? '',
        title: source?.title ?? '',
        price: source ? String(source.price) : '',
        category: (source?.category ?? '') as Category | '',
        date: source?.date ?? todayISO(),
        decision: (source?.decision ?? '') as Decision | '',
        worry: source?.worry ?? '',
        rating: (source && source.decision === 'bought' && !source.draft
          ? source.rating === null
            ? 'later'
            : String(source.rating)
          : '') as RatingValue | '',
        feeling: (skippedFeeling ? (presetFeeling ? skippedFeeling : 'custom') : '') as FeelingValue | '',
        customFeeling: presetFeeling ? '' : skippedFeeling,
        emotion: source?.decision === 'bought' ? source.feeling : '',
        review: source?.decision === 'bought' ? source.review : '',
        thought: source?.decision === 'skipped' ? source.review : '',
      }
    },
    !id,
  )
  // Kept with the draft so that AI results for unfinished writing still belong to it.
  const diaryId = id ?? draft.id
  const [sticker, setSticker] = useState<Sticker | undefined>(draft.values.sticker)
  const [stickerFace, setStickerFace] = useState(draft.values.stickerFace)
  const [body, setBody] = useState(draft.values.body)
  const [title, setTitle] = useState(draft.values.title)
  const [price, setPrice] = useState(draft.values.price)
  const [category, setCategory] = useState(draft.values.category)
  const [date, setDate] = useState(draft.values.date)
  const [decision, setDecision] = useState(draft.values.decision)
  const [worry, setWorry] = useState(draft.values.worry)
  const [rating, setRating] = useState(draft.values.rating)
  const [feeling, setFeeling] = useState(draft.values.feeling)
  const [customFeeling, setCustomFeeling] = useState(draft.values.customFeeling)
  const [emotion, setEmotion] = useState(draft.values.emotion)
  const [review, setReview] = useState(draft.values.review)
  const [thought, setThought] = useState(draft.values.thought)
  const { dirty, failed, clear } = useKeepDraft(draft, {
    sticker, stickerFace, body, title, price, category, date, decision, worry, rating, feeling, customFeeling, emotion, review, thought,
  })
  const [submitted, setSubmitted] = useState<Record<string, string>>({})

  if (id && !source) return <p>수정할 일기를 찾을 수 없어요.</p>
  const heading = source?.draft ? '초안 이어 쓰기' : source ? '일기 고쳐 쓰기' : '새 일기'

  function check() {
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
    return e
  }

  // Only what the last submit flagged is shown, and only while it is still wrong.
  const now = check()
  const errors = Object.fromEntries(Object.keys(submitted).filter((k) => now[k]).map((k) => [k, now[k]]))

  function save() {
    const parsedPrice = parsePrice(price)
    const e = check()
    setSubmitted(e)
    const first = Object.keys(e)[0]
    if (first) {
      const field = document.getElementById(`diary-${first}`)
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: 'center' })
      return
    }

    const diary: Diary = {
      id: diaryId,
      body: body.trim(),
      ...(sticker && { sticker, stickerFace }),
      trialId: source?.trialId ?? null,
      title: title.trim(),
      price: parsedPrice as number,
      category: category as Category,
      date,
      decision: decision as Decision,
      worry: worry.trim(),
      rating: decision === 'bought' && rating && rating !== 'later' ? Number(rating) : null,
      feeling: decision === 'bought' ? emotion.trim() : feeling === 'custom' ? customFeeling.trim() : feeling,
      review: decision === 'bought' ? review.trim() : thought.trim(),
      retros: source?.retros ?? [],
      draft: false,
      createdAt: source?.createdAt ?? Date.now(),
    }
    if (!update((d) => saveDiary(d, diary))) return
    clear()
    if (source && !source.draft) back()
    else replace({ name: 'diaryDetail', id: diary.id })
  }

  return (
    <div className="flex flex-col gap-5 [overflow-wrap:anywhere]">
      <PageTitle
        sub={
          source?.draft
            ? '재판 기록에서 가져온 초안이에요. 고민 원문은 고쳐 쓸 수 있어요.'
            : source?.trialId
              ? '구매·보류 선택만 연결된 재판에 반영돼요. 다른 수정은 일기에만 남아요.'
              : '재판 없이도 바로 기록할 수 있어요.'
        }
      >
        {heading}
      </PageTitle>

      {source && data.trials.some((t) => t.evidence?.some((e) => e.diaryId === source.id)) && (
        <p className="text-sm text-accent">
          수정해 저장하면 이 일기에서 제출한 증거가 친구 화면에서 사라져요.
        </p>
      )}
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
              <dd className="tabular-nums">{formatDate(source.date)}</dd>
              <dt className="text-muted-foreground">선택</dt>
              <dd className="font-bold">
                {source.decision === 'bought' ? '샀어요' : '안 샀어요'}
              </dd>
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
                  aria-invalid={!!errors.date}
                  className={inputClass}
                />
              </Field>
            </>
          )}

          {!source?.draft && (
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
          )}

          {source && decision !== source.decision && (
            <p className="text-sm text-accent" role="status">
              저장하면 이전 선택에 적은 감정, 평가와 후기는 지워져요. 처음 고민과 회고는 남아요.
            </p>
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
              <Field id="diary-emotion" label="구매 당시 감정" optional>
                <input
                  id="diary-emotion"
                  value={emotion}
                  maxLength={40}
                  onChange={(e) => setEmotion(e.target.value)}
                  placeholder="예: 기대됐어요"
                  className={inputClass}
                />
              </Field>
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
                options={[
                  ...FEELINGS.map((f) => ({ value: f, label: f })),
                  { value: 'custom', label: '직접 쓰기' },
                ]}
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
              <Field id="diary-thought" label="한 줄 생각" optional>
                <textarea
                  id="diary-thought"
                  value={thought}
                  maxLength={300}
                  onChange={(e) => setThought(e.target.value)}
                  placeholder="사지 않기로 한 이유를 남겨 보세요."
                  className={textareaClass}
                />
              </Field>
            </div>
          )}
        </div>
      </DiaryPaper>

      <StickerPicker value={sticker} onChange={setSticker} face={stickerFace} onFace={setStickerFace} />

      {decision && title.trim() && (
        <WriterPanel
          source={diaryId}
          body={body}
          apply={(draft) => {
            setBody(draft)
            document.getElementById('diary-body')?.focus()
          }}
          product={title}
          decision={decision}
          reason={worry}
          feeling={decision === 'bought' ? emotion : feeling === 'custom' ? customFeeling : feeling}
          result={decision === 'bought' ? review : thought}
        />
      )}
      <Field
        id="diary-body"
        label="일기 본문"
        optional
        hint="직접 쓴 본문은 AI에 보내지 않아요. 저장하기 전까지 고칠 수 있어요."
      >
        <textarea
          id="diary-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={2000}
          className={textareaClass + ' min-h-44'}
          placeholder="오늘의 선택을 내 말로 남겨 보세요."
        />
      </Field>
      <PaperButton block onClick={save}>
        일기 저장하기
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
      {source?.draft && <DeleteRecord kind="초안" id={source.id} />}
    </div>
  )
}
