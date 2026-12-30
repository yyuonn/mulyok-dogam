'use client'

import { StickerImage } from '../characters'

import { useState } from 'react'
import { addRetro } from '@/lib/mul/actions'
import { formatDate, todayISO, won } from '@/lib/mul/format'
import { itemFor } from '@/lib/mul/items'
import { useMul } from '@/lib/mul/store'
import { ItemArt } from '../item-art'
import { Field, PaperButton, Stamp, textareaClass } from '../primitives'
import { useDraftText } from '../draft'
import { DeleteRecord } from '../delete-record'
import { DiaryPaper } from './diary-list'

export function DiaryDetail({ id }: { id: string }) {
  const { data, update, push } = useMul()
  const diary = data.diaries.find((d) => d.id === id)
  const [retro, setRetro] = useDraftText(`retro:${id}`)
  const [error, setError] = useState('')

  if (!diary) return <p className="py-10 text-center text-muted-foreground">일기를 찾을 수 없어요.</p>

  const criteria = data.criteria.filter((c) => c.sourceDiaryId === diary.id)
  const isBag = diary.trialId === 'bag'

  function submitRetro() {
    const text = retro.trim()
    if (!text) {
      setError('회고를 한 줄 이상 적어 주세요.')
      return
    }
    if (!update((d) => addRetro(d, id, text))) return
    setRetro('')
    setError('')
  }

  return (
    <div className="flex flex-col gap-5 [overflow-wrap:anywhere]">
      <header className="flex flex-col items-center gap-4 border-b border-border pb-5 text-center">
        <ItemArt kind={itemFor(diary.title, diary.category)} className="h-32" />
        <div className="flex flex-col items-center gap-1">
          <p className="text-xs text-muted-foreground tabular-nums">
            {formatDate(diary.date)} · {diary.category}
          </p>
          <h2 className="text-2xl leading-tight font-black">{diary.title}</h2>
        </div>
        <Stamp>{diary.decision === 'bought' ? '구매' : '보류'}</Stamp>
      </header>

      <DiaryPaper>
        <div className="flex flex-col gap-6">
          <section aria-labelledby="dd-worry" className="flex flex-col gap-1">
            <h3 id="dd-worry" className="text-sm font-bold text-muted-foreground">
              처음 고민
            </h3>
            <p className="ruled text-[16px] leading-8 whitespace-pre-wrap">
              {diary.worry || '적어 둔 고민이 없어요.'}
            </p>
          </section>

          <section aria-labelledby="dd-price" className="flex items-baseline justify-between gap-3">
            <h3 id="dd-price" className="text-sm font-bold text-muted-foreground">
              가격
            </h3>
            <p className="text-xl font-black tabular-nums">{won(diary.price)}</p>
          </section>

          <section aria-labelledby="dd-mind" className="flex flex-col gap-1">
            <h3 id="dd-mind" className="text-sm font-bold text-muted-foreground">
              당시 마음
            </h3>
            {diary.sticker && <StickerImage mood={diary.sticker} face={diary.stickerFace} className="w-24 -rotate-3" />}
            {diary.feeling && <p className="font-hand text-3xl leading-snug">{diary.feeling}</p>}
            {diary.decision === 'bought' &&
              (diary.rating === null ? (
                <PaperButton variant="outline" onClick={() => push({ name: 'diaryEdit', id })}>
                  만족도 남기기
                </PaperButton>
              ) : (
                <p className="text-lg font-bold">만족도 {diary.rating} / 5</p>
              ))}
            {diary.review && (
              <div className="mt-2">
                <h4 className="text-sm font-bold text-muted-foreground">
                  {diary.decision === 'bought' ? '후기' : '한 줄 생각'}
                </h4>
                <p className="ruled leading-8 whitespace-pre-wrap">{diary.review}</p>
              </div>
            )}
          </section>

          {diary.body && (
            <section aria-labelledby="dd-body" className="flex flex-col gap-1">
              <h3 id="dd-body" className="text-sm font-bold text-muted-foreground">일기 본문</h3>
              <p className="ruled leading-8 whitespace-pre-wrap">{diary.body}</p>
            </section>
          )}

          <section aria-labelledby="dd-retro" className="flex flex-col gap-3">
            <h3 id="dd-retro" className="text-sm font-bold text-muted-foreground">
              회고
            </h3>
            {isBag && (
              <figure className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-4">
                <ItemArt kind="lid" className="h-24" />
                <figcaption className="text-sm font-bold text-muted-foreground">
                  일주일 뒤, 뚜껑만 남은 현장
                </figcaption>
              </figure>
            )}
            {diary.retros.length > 0 ? (
              <ol className="flex flex-col gap-3">
                {diary.retros.map((r) => (
                  <li key={r.id} className="flex flex-col">
                    <span className="text-xs text-muted-foreground tabular-nums">{formatDate(r.date)}</span>
                    <p className="ruled leading-8 whitespace-pre-wrap">{r.text}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">
                시간이 지나 다시 보면, 그때 마음을 덧붙여 보세요.
              </p>
            )}
            <Field id="retro-input" label={`${formatDate(todayISO())} 회고 추가`} error={retro.trim() ? '' : error}>
              <textarea
                id="retro-input"
                value={retro}
                maxLength={300}
                onChange={(e) => setRetro(e.target.value)}
                aria-invalid={!!error && !retro.trim()}
                className={textareaClass}
              />
            </Field>
            <PaperButton variant="outline" onClick={submitRetro} className="self-start">
              회고 남기기
            </PaperButton>
          </section>

          {criteria.length > 0 && (
            <section
              aria-labelledby="dd-crit"
              className="flex flex-col gap-2 border-t border-dashed border-border pt-4"
            >
              <h3 id="dd-crit" className="text-sm font-bold text-primary">
                이 일기에서 남긴 기준
              </h3>
              <ul className="flex flex-col gap-1">
                {criteria.map((c) => (
                  <li key={c.id} className="font-hand text-2xl leading-snug">
                    {c.text}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </DiaryPaper>

      <div className="flex flex-col gap-2">
        <PaperButton block onClick={() => push({ name: 'criterion', diaryId: diary.id })}>
          내 기준으로 남기기
        </PaperButton>
        <PaperButton block variant="outline" onClick={() => push({ name: 'diaryEdit', id: diary.id })}>
          일기 고쳐 쓰기
        </PaperButton>
        <DeleteRecord kind="일기" id={diary.id} />
      </div>
    </div>
  )
}
