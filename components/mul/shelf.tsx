'use client'

import type { ArtKey } from '@/lib/mul/types'
import { cn } from '@/lib/utils'
import { AsciiArt } from './primitives'

export interface ShelfEntry {
  key: string
  art: ArtKey
  title: string
  meta: string
  onOpen?: () => void
}

export function Shelf({ items, label }: { items: ShelfEntry[]; label: string }) {
  const rows: ShelfEntry[][] = []
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2))

  return (
    <div role="list" aria-label={label} className="spotlight flex flex-col gap-8 px-1 pt-8 pb-2">
      {rows.map((row, r) => (
        <div key={r} className="flex flex-col">
          <div className="grid grid-cols-2 items-end gap-3">
            {row.map((item, i) => (
              <div
                role="listitem"
                key={item.key}
                className="animate-shelf"
                style={{ animationDelay: `${(r * 2 + i) * 90}ms` }}
              >
                {item.onOpen ? (
                  <button
                    type="button"
                    onClick={item.onOpen}
                    className="flex min-h-24 w-full items-end justify-center pb-1 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <AsciiArt art={item.art} size="xs" />
                    <span className="sr-only">
                      {item.title}, {item.meta} 열기
                    </span>
                  </button>
                ) : (
                  <div className="flex min-h-24 w-full items-end justify-center pb-1">
                    <AsciiArt art={item.art} size="xs" />
                    <span className="sr-only">
                      {item.title}, {item.meta}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="h-2.5 bg-foreground/85" />
          <div aria-hidden="true" className="mx-3 h-1.5 bg-foreground/10" />
          <div aria-hidden="true" className="mt-2 grid grid-cols-2 gap-3">
            {row.map((item) => (
              <Plaque key={item.key} title={item.title} meta={item.meta} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function Plaque({ title, meta, className }: { title: string; meta: string; className?: string }) {
  return (
    <span
      className={cn(
        'mx-auto flex w-[88%] flex-col items-center border border-foreground/60 bg-muted px-2 py-1.5 text-center',
        className,
      )}
    >
      <span className="text-[13px] leading-tight font-black">{title}</span>
      <span className="text-[11px] leading-tight text-muted-foreground tabular-nums">{meta}</span>
    </span>
  )
}
