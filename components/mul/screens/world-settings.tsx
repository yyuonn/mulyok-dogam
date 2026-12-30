'use client'

import { Clerk } from '../characters'

import { useState } from 'react'
import { unpublish } from '@/lib/court/client'
import { WORLDS, getWorld } from '@/lib/mul/sample-data'
import { AiSettings } from '../ai-request'
import { useMul } from '@/lib/mul/store'
import type { WorldId } from '@/lib/mul/types'
import { cn } from '@/lib/utils'
import { PaperButton, Switch } from '../primitives'

function WorldList({ value, onChange, name }: { value: WorldId; onChange: (w: WorldId) => void; name: string }) {
  return (
    <fieldset className="flex flex-col">
      <legend className="sr-only">세계 선택</legend>
      <div className="flex flex-col gap-2">
        {WORLDS.map((w) => {
          const active = value === w.id
          return (
            <label
              key={w.id}
              className={cn(
                'flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring',
                active ? 'bg-muted ring-2 ring-primary' : 'bg-card hover:bg-muted/60',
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
                className="flex h-10 w-14 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold"
                style={{ letterSpacing: 0, background: w.paper, color: w.id === 'inner' ? '#F5F1FF' : '#26283F' }}
              >
                {w.symbol}
              </span>
              <span className="flex flex-1 flex-col">
                <span className={cn('text-[17px]', active ? 'font-black' : 'font-bold')}>{w.name}</span>
                <span className="text-sm text-pretty text-muted-foreground">
                  {w.space} · {w.tagline}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full border-2',
                  active ? 'border-primary' : 'border-border',
                )}
              >
                {active && <span className="size-2.5 rounded-full bg-primary" />}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function WorldSelectScreen() {
  const { data, enterWorld, readFailed } = useMul()
  const [selected, setSelected] = useState(data.world)

  if (readFailed) {
    return <PaperButton block onClick={() => window.location.reload()}>다시 읽기</PaperButton>
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="world-print flex items-center justify-center gap-4 rounded-2xl bg-muted p-4">
        <Clerk className="w-24" />
        <p className="rounded-xl bg-card px-3 py-2 text-[15px] font-bold">
          <span className="mb-1 block text-xs font-bold text-primary">지갑 서기</span>
          어느 세계로 접수할까요?
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl leading-tight font-black text-balance">기록할 세계를 골라 주세요</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          기록은 이 브라우저에만 저장돼요. 브라우저 데이터를 지우면 기록도 사라져요. 세계는 설정에서 바꿀 수 있어요.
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
  const { data, enterWorld, resetAll, login, push } = useMul()
  const [choice, setChoice] = useState(data.world)
  const [confirming, setConfirming] = useState(false)
  const published = data.trials.flatMap((t) => (t.sharedId ? [t.sharedId] : []))
  const [removeShared, setRemoveShared] = useState(true)
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState(false)

  async function reset() {
    if (sending) return
    setProblem(false)
    if (published.length && removeShared) {
      setSending(true)
      const results = await Promise.all(published.map(unpublish))
      setSending(false)
      if (results.some((r) => r !== 'done')) {
        setProblem(true)
        return
      }
    }
    resetAll()
  }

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

      {login.length > 0 && (
        <section aria-labelledby="set-login" className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="set-login" className="text-xl font-black">
              로그인
            </h2>
            <p className="text-sm text-muted-foreground">공개한 고민과 의견을 다른 기기에서도 관리해요.</p>
          </div>
          <PaperButton variant="outline" className="self-start" onClick={() => push({ name: 'account' })}>
            로그인 관리
          </PaperButton>
        </section>
      )}

      <AiSettings />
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
          <div role="alertdialog" aria-labelledby="reset-q" className="flex flex-col gap-3 rounded-2xl border border-accent bg-card p-4">
            <p id="reset-q" className="font-bold">
              재판, 일기, 내 기준, 세계 설정과 앱 권한이 모두 지워져요. 되돌릴 수 없어요. 정말 지울까요?
            </p>
            {published.length > 0 && (
              <>
                <Switch
                  id="reset-shared"
                  label={`모두에게 공개한 고민 ${published.length}건도 삭제`}
                  checked={removeShared}
                  onChange={setRemoveShared}
                />
                {!removeShared && (
                  <p className="text-sm">공개한 고민은 재판소에 남아요. 나중에 이 브라우저의 재판소 목록에서 지울 수 있어요.</p>
                )}
              </>
            )}
            {problem && (
              <p role="alert" className="text-sm font-bold text-accent">
                공개한 고민을 지우지 못해 초기화를 멈췄어요. 잠시 뒤에 다시 누르거나, 위 스위치를 끄고 진행해 주세요.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <PaperButton variant="outline" onClick={() => setConfirming(false)}>
                취소
              </PaperButton>
              <PaperButton
                disabled={sending}
                onClick={() => void reset()}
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
