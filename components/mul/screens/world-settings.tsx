'use client'

import { useState } from 'react'
import { WORLDS, getWorld } from '@/lib/mul/sample-data'
import { useMul } from '@/lib/mul/store'
import type { WorldId } from '@/lib/mul/types'
import { cn } from '@/lib/utils'
import { AsciiArt, PaperButton } from '../primitives'

function WorldList({ value, onChange, name }: { value: WorldId; onChange: (w: WorldId) => void; name: string }) {
  return (
    <fieldset className="flex flex-col">
      <legend className="sr-only">세계 선택</legend>
      <div className="flex flex-col border-t-2 border-foreground">
        {WORLDS.map((w) => {
          const active = value === w.id
          return (
            <label
              key={w.id}
              className={cn(
                'flex min-h-16 cursor-pointer items-center gap-3 border-b border-border px-2 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
                active ? 'bg-muted' : 'hover:bg-muted/60',
              )}
            >
              <input
                type="radio"
                name={name}
                value={w.id}
                checked={active}
                onChange={() => onChange(w.id)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-10 w-14 shrink-0 items-center justify-center border font-mono text-xs',
                  active ? 'border-accent text-accent' : 'border-border text-muted-foreground',
                )}
                style={{ letterSpacing: 0 }}
              >
                {w.symbol}
              </span>
              <span className="flex flex-1 flex-col">
                <span className={cn('text-[17px]', active ? 'font-black' : 'font-bold')}>{w.name}</span>
                <span className="text-sm text-muted-foreground">
                  {w.space} · {w.tagline}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full border-2',
                  active ? 'border-accent' : 'border-border',
                )}
              >
                {active && <span className="size-2.5 rounded-full bg-accent" />}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function WorldSelectScreen() {
  const { data, enterWorld } = useMul()
  const [selected, setSelected] = useState(data.world)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-3 pt-2">
        <AsciiArt art="wallet" size="lg" />
        <p className="border border-foreground/60 px-3 py-1.5 text-[15px]">
          <span className="mr-1.5 text-xs font-bold text-muted-foreground">지갑 서기</span>
          어느 세계로 접수할까요?
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-[26px] leading-tight font-black text-balance">기록할 세계를 골라 주세요</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          세계마다 다른 홈이 열려요. 설정에서 세계를 바꿔도 내 기록은 그대로예요.
        </p>
      </div>
      <WorldList name="world-first" value={selected} onChange={setSelected} />
      <PaperButton block onClick={() => enterWorld(selected)}>
        {getWorld(selected).enter}
      </PaperButton>
    </div>
  )
}

export function SettingsScreen() {
  const { data, enterWorld, resetAll } = useMul()
  const [choice, setChoice] = useState(data.world)
  const [confirming, setConfirming] = useState(false)

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="set-world" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="set-world" className="text-xl font-black">
            세계 바꾸기
          </h2>
          <p className="text-sm text-muted-foreground">세계를 바꿔도 일기와 기준은 그대로 남아요.</p>
        </div>
        <WorldList name="world-settings" value={choice} onChange={setChoice} />
        <PaperButton block onClick={() => enterWorld(choice)}>{getWorld(choice).enter}</PaperButton>
      </section>

      <section aria-labelledby="set-reset" className="flex flex-col gap-3">
        <h2 id="set-reset" className="text-xl font-black">
          체험 기록 초기화
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          이 브라우저에 저장된 물욕도감 기록만 지우고 첫 방문 화면으로 돌아가요. 다른 사이트의 데이터는 건드리지 않아요.
        </p>
        {!confirming ? (
          <PaperButton variant="seal" onClick={() => setConfirming(true)} className="self-start">
            체험 기록 초기화
          </PaperButton>
        ) : (
          <div role="alertdialog" aria-labelledby="reset-q" className="flex flex-col gap-3 border-2 border-accent p-4">
            <p id="reset-q" className="font-bold">
              재판, 일기, 내 기준이 모두 지워져요. 되돌릴 수 없어요. 정말 지울까요?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <PaperButton variant="outline" onClick={() => setConfirming(false)}>
                취소
              </PaperButton>
              <PaperButton
                onClick={resetAll}
                className="border-accent bg-accent text-accent-foreground hover:bg-accent/90"
              >
                모두 지우기
              </PaperButton>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
