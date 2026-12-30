'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { lookFor, outfitParts, ROUND_GLASSES_AT, type Look, type Outfit, type Slot } from '@/lib/mul/outfit'
import { savedDiaries } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import { Clerk, OutfitItem } from '../characters'
import { PaperButton } from '../primitives'

const slots: { id: Slot; label: string }[] = [
  { id: 'hat', label: '모자' },
  { id: 'eyes', label: '안경' },
  { id: 'top', label: '옷' },
]

export function DressScreen() {
  const { data, update } = useMul()
  const [slot, setSlot] = useState<Slot | null>(null)
  const lastSlot = useRef<Slot | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const saved = savedDiaries(data).length
  const look = lookFor(data.outfit, saved)
  const wear = (outfit: Outfit | undefined) => update((d) => ({ ...d, outfit }))
  const locked = (part: Slot, id: string) => part === 'eyes' && id === 'round' && saved < ROUND_GLASSES_AT

  // The pressed button disappears when the view changes, so move focus to its counterpart.
  useLayoutEffect(() => {
    if (slot) titleRef.current?.focus({ preventScroll: true })
    else if (lastSlot.current) document.getElementById(`dress-${lastSlot.current}`)?.focus({ preventScroll: true })
    lastSlot.current = slot
  }, [slot])

  function shuffle() {
    const next = Object.fromEntries(
      slots.map(({ id }) => {
        const ids = Object.keys(outfitParts[id]).filter((x) => x !== look[id] && !locked(id, x))
        return [id, ids[Math.floor(Math.random() * ids.length)]]
      }),
    )
    wear(next as Look)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="world-print flex justify-center rounded-2xl bg-muted px-4 py-4">
        <Clerk className="w-44" />
        <p role="status" className="sr-only">
          {slots.map(({ id, label }) => `${label} ${(outfitParts[id] as Record<string, string>)[look[id]]}`).join(', ')}
        </p>
      </div>
      {!slot ? (
        <div className="grid grid-cols-3 gap-2">
          {slots.map(({ id, label }) => (
            <PaperButton key={id} id={`dress-${id}`} variant="outline" onClick={() => setSlot(id)}>
              {label}
            </PaperButton>
          ))}
          <PaperButton className="col-span-3" onClick={shuffle}>
            아무거나 입히기
          </PaperButton>
        </div>
      ) : (
        <section aria-labelledby="dress-title" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="dress-title" ref={titleRef} tabIndex={-1} className="text-xl font-black outline-none">
              {slots.find((s) => s.id === slot)!.label} 고르기
            </h2>
            <PaperButton variant="quiet" className="text-sm" onClick={() => setSlot(null)}>
              다른 것 꾸미기
            </PaperButton>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(outfitParts[slot]).map(([id, name]) => (
              <button
                key={id}
                type="button"
                data-item={`${slot}-${id}`}
                aria-pressed={look[slot] === id}
                disabled={locked(slot, id)}
                onClick={() => wear({ ...data.outfit, [slot]: id })}
                className="relative flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-xl border bg-card px-1.5 py-2 text-sm font-bold hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:border-dashed disabled:bg-transparent disabled:text-muted-foreground aria-pressed:bg-muted aria-pressed:ring-2 aria-pressed:ring-primary"
              >
                {look[slot] === id && <span aria-hidden="true" className="absolute -top-2 -right-1 flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">✓</span>}
                <OutfitItem slot={slot} id={id} />
                <span>{name}</span>
                {locked(slot, id) && <span className="text-xs font-normal">일기 {ROUND_GLASSES_AT}편부터</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <p className="text-sm text-muted-foreground">고르면 바로 저장돼요. 나에게만 보여요.</p>
            <PaperButton variant="quiet" className="text-sm" onClick={() => wear(undefined)}>
              처음 모습으로
            </PaperButton>
          </div>
        </section>
      )}
    </div>
  )
}
