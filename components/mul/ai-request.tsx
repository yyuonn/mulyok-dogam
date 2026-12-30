'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { browserKey } from '@/lib/court/client'
import {
  AI_PER_DAY,
  features,
  inputs,
  labels,
  scopeKey,
  validateResult,
  type Feature,
  type Input,
  type Result,
} from '@/lib/ai/contracts'
import { cacheResult, writerUses, WRITER_LIMIT } from '@/lib/ai/cache'
import { useMul } from '@/lib/mul/store'
import { PaperButton, Switch } from './primitives'

const notice =
  'Gemini 무료 서비스의 입력과 출력은 제품 개선에 사용되거나 사람이 검토할 수 있어요. 개인정보와 민감한 내용은 빼 주세요.'
const mockNote = '모의 검수 · 이 앱의 테스트 서버에서 예시를 반환해요. Google로 보내지 않아요.'

export function AiSettings() {
  const { mode, data, update } = useMul()
  const [asking, setAsking] = useState(false)
  const { aiEnabled, permissions } = data.settings
  if (mode === 'off') return null
  const allowed = Object.keys(permissions).filter((k) => permissions[k])
  const enable = (on: boolean) => {
    setAsking(false)
    update((d) => ({
      ...d,
      settings: { aiEnabled: on, permissions: on ? d.settings.permissions : {} },
    }))
  }
  return (
    <section className="flex flex-col gap-3 border-y border-border py-5" aria-labelledby="ai-settings">
      <h2 id="ai-settings" className="text-xl font-black">
        AI 사용 및 전송 권한
      </h2>
      <p className="text-sm text-muted-foreground">
        {mode === 'mock' ? mockNote : '국내 만 18세 이상 전용 · Google Gemini'}
      </p>
      <Switch
        id="use-ai"
        label="AI 기능 사용"
        checked={aiEnabled}
        onChange={(on) => (on && mode !== 'mock' ? setAsking(true) : enable(on))}
      />
      {asking && !aiEnabled && (
        <div role="group" aria-labelledby="ai-age" className="flex flex-col gap-3 rounded-2xl bg-muted px-4 py-3 break-keep">
          <h3 id="ai-age" className="font-black">
            만 18세 이상인가요?
          </h3>
          <p className="text-sm leading-relaxed">AI 기능은 국내 만 18세 이상만 쓸 수 있어요. 다른 기능은 나이와 상관없이 쓸 수 있어요.</p>
          <div className="grid grid-cols-2 gap-2">
            <PaperButton variant="outline" onClick={() => setAsking(false)}>
              아니요
            </PaperButton>
            <PaperButton onClick={() => enable(true)}>네, 맞아요</PaperButton>
          </div>
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        기능을 켜도 직접 요청하기 전에는 전송하지 않아요. 끄면 허용 내역과 AI 결과가 지워지고 일기와 기준은
        남아요.
      </p>
      {aiEnabled && (
        <>
          <p className="text-sm">{notice}</p>
          {mode !== 'mock' && (
            <p className="text-sm">
              하루 {AI_PER_DAY}번까지 요청할 수 있어요. 횟수를 세려고 이 브라우저의 구분값과 횟수만 서버에 잠시 저장해요.
            </p>
          )}
          <h3 className="font-bold">항상 허용한 항목</h3>
          {!allowed.length && <p className="text-sm text-muted-foreground">아직 허용한 항목이 없어요.</p>}
          {allowed.map((key) => {
            const [scope, f, items = ''] = key.split(':')
            return (
              <div
                key={key}
                className="flex items-center justify-between gap-2 border-t border-dashed border-border"
              >
                <div className="text-sm">
                  <strong>
                    {features[f as Feature]} · {scope === 'mock' ? '모의' : 'Gemini'}
                  </strong>
                  <p>
                    {items
                      .split(',')
                      .map((k) => labels[k])
                      .join(' · ')}
                  </p>
                </div>
                <PaperButton
                  variant="quiet"
                  className="shrink-0"
                  onClick={() =>
                    update((d) => {
                      const permissions = { ...d.settings.permissions }
                      delete permissions[key]
                      return { ...d, settings: { ...d.settings, permissions } }
                    })
                  }
                >
                  허용 철회
                </PaperButton>
              </div>
            )
          })}
        </>
      )}
    </section>
  )
}

function display(value: unknown, key?: string): string {
  if (typeof value === 'boolean') return value ? '예' : '아니요'
  if (Array.isArray(value)) return value.map((v, i) => `${i + 1}. ${display(v)}`).join('\n')
  if (value && typeof value === 'object')
    return Object.entries(value)
      .map(([k, v]) => `${labels[k]} ${display(v, k)}`)
      .join(' · ')
  return key === 'decision' && value === 'bought'
    ? '구매'
    : key === 'decision' && value === 'skipped'
      ? '보류'
      : value === null
        ? '평가 없음'
        : String(value)
}

type Props<F extends Feature> = {
  feature: F
  source: string
  input: Input<F>
  action: string
  sourceIds?: string[]
  period?: string
  fallback?: ReactNode
  children: (result: Result<F>) => ReactNode
}

export function AiRequest<F extends Feature>(props: Props<F>) {
  const { data, mode } = useMul()
  if (mode === 'off' || !data.settings.aiEnabled) return null
  const parsed = inputs[props.feature].safeParse(props.input)
  if (!parsed.success)
    return (
      <>
        <p className="text-sm text-accent">
          {features[props.feature]} 요청을 보류했어요. 개인정보·금액·연락처가 포함됐거나 입력 범위를
          벗어났어요. 원문을 확인해 주세요.
        </p>
        {props.fallback}
      </>
    )
  const input = parsed.data as Input<F>
  const request = JSON.stringify(
    props.sourceIds ? [mode, input, props.period, props.sourceIds] : [mode, input],
  )
  return (
    <RequestControl
      {...props}
      input={input}
      request={request}
      key={JSON.stringify([props.feature, props.source, request])}
    />
  )
}

function RequestControl<F extends Feature>({
  feature,
  source,
  input,
  action,
  request,
  sourceIds,
  period,
  fallback,
  children,
}: Props<F> & { request: string }) {
  const { mode, data, update, isCurrent } = useMul()
  const writer = feature === 'diary'
  const remaining = WRITER_LIMIT - writerUses(data, source, mode)
  const limited = writer && remaining <= 0
  const scope = scopeKey(mode, feature, input)
  const allowed = data.settings.permissions[scope] === true
  const cached = data.aiResults?.find(
    (item) => item.feature === feature && item.source === source && item.request === request,
  )
  const output = cached && validateResult(feature, input, cached.result)
  const [review, setReview] = useState(false)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const active = useRef<AbortController | null>(null)
  const stale = '다른 화면에서 기록이 바뀌었어요. 새로고침한 뒤 다시 확인해 주세요.'
  useLayoutEffect(
    () => () => {
      active.current?.abort()
      active.current = null
    },
    [],
  )

  async function send(remember = false) {
    if (limited || active.current || !data.settings.aiEnabled || (!review && !allowed)) return
    if (!isCurrent()) {
      setFailure(stale)
      return
    }
    if (
      remember &&
      !update((d) => ({
        ...d,
        settings: { ...d.settings, permissions: { ...d.settings.permissions, [scope]: true } },
      }))
    )
      return
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setReview(false)
    setFailure('')
    const timer = setTimeout(() => controller.abort(), 35000)
    try {
      const response = await fetch('/api/ai/' + feature, {
        method: 'POST',
        cache: 'no-store',
        signal: controller.signal,
        redirect: 'error',
        headers: {
          'content-type': 'application/json',
          'x-mulyok-mode': mode,
          'x-mulyok-consent': 'approved',
          ...(mode !== 'mock' && { 'x-mulyok-key': browserKey(true) ?? '' }),
          ...(mode === 'mock' && writer
            ? { 'x-mulyok-demo-version': String(WRITER_LIMIT - remaining + 1) }
            : {}),
        },
        body: JSON.stringify(input),
      })
      if (!response.ok) {
        const reason =
          response.status === 429
            ? (await response.json().catch(() => null))?.error === 'daily'
              ? '오늘 쓸 수 있는 AI 횟수를 모두 썼어요. 내일 다시 쓸 수 있어요.'
              : '요청 한도에 도달했어요.'
            : response.status === 504
              ? '응답 시간이 초과됐어요.'
              : response.status === 503
                ? '서버 설정이 준비되지 않았어요.'
                : '요청을 처리하지 못했어요.'
        if (active.current === controller) setFailure(reason)
        return
      }
      const result = validateResult(feature, input, await response.json())
      if (active.current !== controller || controller.signal.aborted) return
      if (!isCurrent()) {
        setFailure(stale)
        return
      }
      if (!result) {
        setFailure('응답 형식을 확인할 수 없어요.')
        return
      }
      const entry = {
        feature,
        source,
        sourceIds,
        request,
        result,
        createdAt: Date.now(),
        ...(feature === 'analysis' ? { through: period, mode } : {}),
      }
      if (update((d) => cacheResult(d, entry, mode))) setShow(true)
    } catch {
      if (active.current === controller)
        setFailure(controller.signal.aborted ? '응답 시간이 초과됐어요.' : '응답을 확인할 수 없어요.')
    } finally {
      clearTimeout(timer)
      if (active.current === controller) {
        active.current = null
        setBusy(false)
      }
    }
  }

  function begin() {
    if (limited) return
    setFailure('')
    if (allowed) void send()
    else setReview(true)
  }
  const preview = (
    <div className="space-y-2 text-sm [overflow-wrap:anywhere]">
      <p>{notice}</p>
      <p>브라우저 저장과 친구 공개는 별개예요. 요청 항목과 결과는 이 브라우저에 남아요.</p>
      <dl className="space-y-2 border-y border-dashed border-border py-2">
        {Object.entries(input).map(([key, v]) => (
          <div key={key}>
            <dt className="font-bold">{labels[key]}</dt>
            <dd className="whitespace-pre-wrap">{display(v, key)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )

  return (
    <section
      aria-label={features[feature]}
      className="flex flex-col gap-3 border-t border-border pt-4 [overflow-wrap:anywhere]"
    >
      <h3 className="text-base font-black">{features[feature]}</h3>
      {mode === 'mock' && <p className="text-xs font-bold text-muted-foreground">{mockNote}</p>}
      {writer && (
        <p className="text-sm text-muted-foreground">
          {limited
            ? '생성 횟수를 모두 썼어요. 직접 편집하고 저장할 수 있어요.'
            : '남은 생성 ' + remaining + '회 · 문체 변경 후 생성도 포함해요. 실패는 차감하지 않아요.'}
        </p>
      )}
      {output &&
        cached &&
        !busy &&
        !review &&
        (show ? (
          <div key={cached.createdAt} className="space-y-2 rounded-2xl bg-muted p-3">
            <p className="text-xs">
              {mode === 'mock' ? '예시' : 'AI'} · {new Date(cached.createdAt).toLocaleString('ko-KR')}
            </p>
            {children(output)}
          </div>
        ) : (
          <PaperButton variant="outline" onClick={() => (isCurrent() ? setShow(true) : setFailure(stale))}>
            저장한 결과 보기
          </PaperButton>
        ))}
      {busy ? (
        <p role="status">{features[feature]} 응답을 기다리고 있어요.</p>
      ) : limited || (output && (!writer || !show)) ? null : review ? (
        <>
          <h4 className="font-bold">{mode === 'mock' ? '테스트 서버' : 'Google Gemini'}에 보낼 내용</h4>
          {preview}
          <p className="text-sm text-muted-foreground">
            항상 허용하면 다음부터 같은 기능과 항목은 내용이 바뀌어도 요청 버튼을 누르면 바로 보내요. 설정에서
            철회할 수 있어요.
          </p>
          <PaperButton onClick={() => send()}>한 번 허용</PaperButton>
          <PaperButton variant="outline" onClick={() => send(true)}>
            이 항목 항상 허용
          </PaperButton>
          <div className="grid grid-cols-2">
            <PaperButton variant="quiet" onClick={() => setReview(false)}>
              허용 안 함
            </PaperButton>
            <PaperButton variant="quiet" onClick={() => setReview(false)}>
              취소
            </PaperButton>
          </div>
        </>
      ) : (
        <>
          {allowed && (
            <details>
              <summary className="cursor-pointer py-2 text-sm">항상 허용 중 · 전송 내용 확인</summary>
              {preview}
            </details>
          )}
          <PaperButton variant="outline" onClick={begin}>
            {output ? '초안 다시 생성하기' : action}
          </PaperButton>
        </>
      )}
      {failure && fallback}
      {failure && (
        <p role="alert" className="text-sm text-accent">
          지금은 AI를 사용할 수 없어요. {failure} 직접 기록하거나 나중에 다시 시도해 주세요.
        </p>
      )}
    </section>
  )
}
