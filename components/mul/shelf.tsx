'use client'

import { formatDate, won } from '@/lib/mul/format'
import { itemFor, type ItemKind } from '@/lib/mul/items'
import { useMul } from '@/lib/mul/store'
import type { Decision, Diary } from '@/lib/mul/types'
import { cn } from '@/lib/utils'
import { ItemArt } from './item-art'

export interface ShelfEntry {
  key: string
  art: ItemKind
  title: string
  meta: string
  detail?: string
  decision?: Decision
  onOpen?: () => void
  onRetro?: () => void
}

export function DiaryShelf({
  diaries,
  label,
  museum = false,
}: {
  diaries: Diary[]
  label: string
  museum?: boolean
}) {
  const { push } = useMul()
  return (
    <Shelf
      label={label}
      items={diaries.map((d) => ({
        key: d.id,
        art: itemFor(d.title, d.category),
        title: d.title,
        meta: `${formatDate(d.date)} · ${d.category}`,
        detail:
          d.decision === 'skipped'
            ? won(d.price)
            : `${won(d.price)} · ${d.rating === null ? '평가 전' : d.rating + '점'}`,
        decision: d.decision,
        onOpen: () => push({ name: 'diaryDetail', id: d.id }),
        onRetro: museum ? () => push({ name: 'diaryDetail', id: d.id, focusRetro: true }) : undefined,
      }))}
    />
  )
}

export function Shelf({ items, label }: { items: ShelfEntry[]; label: string }) {
  return (
    <ul aria-label={label} className="spotlight grid grid-cols-2 gap-y-7 pt-4 pb-2">
      {items.map((item, i) => {
        const display = (
          <>
            <span className="mx-auto grid min-h-36 w-full max-w-48 grid-rows-[2rem_1fr] justify-items-center pb-2">
              {item.decision && (
                <span
                  className={cn(
                    'mr-2 self-start justify-self-end -rotate-6 rounded-md border px-1.5 py-0.5 text-xs font-black',
                    item.decision === 'bought' ? 'border-accent text-accent' : 'border-primary text-primary',
                  )}
                >
                  {item.decision === 'bought' ? '구매' : '보류'}
                </span>
              )}
              <ItemArt kind={item.art} className="row-start-2 w-28 max-w-[80%] self-end" />
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'block h-2.5 bg-primary shadow-[0_5px_0_0_var(--border)]',
                i > 0 && i === items.length - 1 && i % 2 === 0 && 'w-[200%] pointer-events-none',
              )}
            />
            <Plaque title={item.title} meta={item.meta} detail={item.detail} className="mt-3 max-w-48" />
            {item.onRetro && (
              <span className="mt-2 block text-sm font-bold text-primary">그날 일기 펼치기</span>
            )}
          </>
        )
        return (
          <li
            key={item.key}
            className={cn(
              'animate-shelf flex min-w-0 flex-col text-center',
              items.length === 1 && 'col-span-2',
            )}

            style={{ animationDelay: `${Math.min(i, 4) * 70}ms` }}
          >
            {item.onOpen ? (
              <button
                type="button"
                onClick={item.onOpen}
                className="w-full hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
              >
                {display}
              </button>
            ) : (
              <div>{display}</div>
            )}
            {item.onRetro && (
              <button
                type="button"
                onClick={item.onRetro}
                className="mx-auto mt-2 min-h-11 w-[91%] max-w-48 rounded-xl border border-primary bg-card text-sm font-bold text-primary"
              >
                지금 마음 적기
                <span className="sr-only">
                  {' '}
                  · {item.title} {item.meta}
                </span>
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function Plaque({
  title,
  meta,
  detail,
  className,
}: {
  title: string
  meta: string
  detail?: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'mx-auto flex w-[91%] flex-col items-center gap-1 rounded-lg border border-border bg-card px-1 py-2 text-center [overflow-wrap:anywhere]',
        className,
      )}
    >
      <span className="text-sm leading-tight font-black">{title}</span>
      <span className="text-xs leading-tight text-muted-foreground tabular-nums">{meta}</span>
      {detail && <span className="text-xs font-bold tabular-nums">{detail}</span>}
    </span>
  )
}
