'use client'

import { useEffect, useState } from 'react'
import { labels, type Result } from '@/lib/ai/contracts'
import { monthlySummary, readReport, type MonthlySummary } from '@/lib/ai/monthly'
import { formatDate, todayISO } from '@/lib/mul/format'
import { useMul } from '@/lib/mul/store'
import type { AiResult, Diary } from '@/lib/mul/types'
import { AiRequest } from './ai-request'

function monthName(month: string) {
  return month.slice(0, 4) + '년 ' + Number(month.slice(5, 7)) + '월'
}

function useToday() {
  const [today, setToday] = useState(todayISO)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function refresh() {
      clearTimeout(timer)
      setToday(todayISO())
      const next = new Date()
      next.setHours(24, 0, 0, 0)
      timer = setTimeout(refresh, Math.max(100, next.getTime() - Date.now() + 50))
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return today
}

function Sources({ items, label }: { items: Diary[]; label: string }) {
  const { push } = useMul()
  const [open, setOpen] = useState(false)
  if (!items.length) return null
  return (
    <div className="border-t border-dashed border-border">
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-bold text-primary"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        {label} {items.length}건 <span aria-hidden>{open ? '−' : '+'}</span>
      </button>
      {open && (
        <ul className="divide-y divide-border">
          {items.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => push({ name: 'diaryDetail', id: d.id })}
                className="flex min-h-11 w-full items-center justify-between gap-2 py-2 text-left hover:bg-muted"
              >
                <span>
                  <span className="block text-xs text-muted-foreground">
                    {formatDate(d.date)} · {d.category} · {d.decision === 'bought' ? '구매' : '보류'}
                  </span>
                  <span className="font-bold">{d.title}</span>
                </span>
                <span aria-hidden>›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function LocalStats({ summary: s }: { summary: MonthlySummary }) {
  const [open, setOpen] = useState(false)
  const { stats } = s
  if (!stats.saved.length) return null
  return (
    <div className="text-sm">
      <button
        type="button"
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between gap-2 border-y border-border font-bold"
        onClick={() => setOpen(!open)}
      >
        기간 통계와 원본 일기 <span aria-hidden>{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="space-y-3 pt-3">
          <p>
            구매 {stats.bought.length}건 · 보류 {stats.skipped.length}건 ({s.skipRate}%)
          </p>
          <p>
            구매 평가 {stats.ratedCount}건 ·{' '}
            {stats.avg === null ? '평가 없음' : '평균 ' + stats.avg.toFixed(1) + '점'}
          </p>
          <table className="w-full table-fixed text-right text-xs tabular-nums">
            <thead>
              <tr className="border-b border-border">
                <th className="py-2 text-left" scope="col">
                  분야
                </th>
                <th scope="col">구매 수</th>
                <th scope="col">구매 비중</th>
                <th scope="col">평가 수</th>
                <th scope="col">평균</th>
              </tr>
            </thead>
            <tbody>
              {s.input.categories.map((c, i) => (
                <tr key={c.category} className="border-b border-dashed border-border">
                  <th className="py-2 text-left" scope="row">
                    {c.category}
                  </th>
                  <td>{c.purchases}건</td>
                  <td>{stats.bought.length ? s.shares[i] + '%' : '—'}</td>
                  <td>{c.rated}건</td>
                  <td>{c.average === null ? '—' : c.average.toFixed(1) + '점'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">
            구매 비중은 전체 구매 건수 기준이에요. 미평가 구매는 평균에서 제외해요.
          </p>
          <h3 className="font-bold">감정별 선택</h3>
          {s.feelings.length ? (
            s.feelings.map((g) => (
              <div key={g.label} className="flex justify-between gap-3">
                <span>{g.label}</span>
                <span className="shrink-0">
                  구매 {g.bought}건 · 보류 {g.skipped}건
                </span>
              </div>
            ))
          ) : (
            <p>감정을 적은 기록이 없어요.</p>
          )}
          <Sources label="기간 내 일기" items={stats.saved} />
        </div>
      )}
    </div>
  )
}

const rules: Record<Result<'analysis'>['type'], string> = {
  '신중한 탐정': '고민을 적고 재판을 거친 결정이 전체 기록의 60% 이상이에요.',
  '취향 수집가': '같은 분야에서 두 달 이상, 총 5건 이상 구매했고 전체 구매의 60% 이상을 차지해요.',
  '소확행 탐험가': '구매 금액이 기간 중앙값보다 낮고 평가가 4~5점인 일기가 3건 이상이에요.',
  '감정 여행자': '같은 감정에 같은 선택을 남긴 기록이 4건 이상이고 해당 감정 기록의 75% 이상이에요.',
  '지갑 수호자': '두 달 이상 보류했고 전체 기간에 구매보다 보류가 많아요.',
  '호기심 연구원': '4개 이상 분야에서 이름이 다른 물건이나 경험을 10건 이상 기록했어요.',
  '가치 감별사': '4~5점 구매 중 자주 쓰거나 유용하다는 표현이 최근 회고에 있는 일기가 3건 이상이에요.',
  '균형 조율사': '4개 이상 분야에서 총 8건 이상 구매했고 가장 큰 분야의 지출 비중도 40% 이하예요.',
  '근거 부족': '분석할 일기 수를 채워도 뚜렷하게 반복되는 경향이 없으면 유형을 정하지 않아요.',
}

function Report({
  summary: s,
  result,
  entry,
}: {
  summary: MonthlySummary
  result: Result<'analysis'>
  entry: AiResult
}) {
  const { type, evidence, title, value, observation, action } = result
  const detail =
    evidence === 'topPurchases' ? s.topCategory : evidence === 'repeatedChoice' ? s.matchedFeeling : null
  const insufficient = type === '근거 부족'
  return (
    <article
      className="space-y-3 rounded-2xl bg-muted px-4 py-4"
      aria-label={monthName(entry.source) + ' 분석 결과'}
    >
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-primary">
        <span>
          {monthName(entry.source)} · {entry.mode === 'mock' ? '예시 분석' : 'AI 분석'}
        </span>
        <span>{insufficient ? '분류 보류' : type}</span>
      </div>
      <h3 className="font-hand text-3xl leading-tight">
        {insufficient ? '아직 유형을 정하기 어려워요' : title}
      </h3>
      <p className="text-xs text-muted-foreground">
        {formatDate(s.start)} ~ {formatDate(s.through)}
      </p>
      <p className="text-sm font-bold">
        {detail && detail + ' · '}
        {labels[evidence]} {value}건
      </p>
      <p className="text-[15px] leading-relaxed">{observation}</p>
      <div className="border-t border-border pt-3 text-sm">
        <strong className="mb-1 block text-primary">다음에 해볼 일</strong>
        {action}
      </div>
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer py-3 font-bold">분류 기준 보기</summary>
        <p className="pb-2">{rules[type]}</p>
      </details>
      <Sources label="근거 일기" items={s.evidence[evidence].length ? s.evidence[evidence] : s.stats.saved} />
    </article>
  )
}

function Period({
  end,
  entry,
  today,
  enabled,
}: {
  end: string
  entry?: AiResult
  today: string
  enabled: boolean
}) {
  const { data, mode } = useMul()
  const s = monthlySummary(data, end)
  const report = entry && readReport(data, entry, mode, today)
  const outdated = entry && !report
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">
          {formatDate(s.start)} ~ {formatDate(end)}
        </span>
        <strong>총 {s.stats.saved.length}건</strong>
      </div>
      <ol className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card text-center">
        {s.period.map((m, i) => (
          <li key={m} className="space-y-1 py-3">
            <div className="text-xs font-bold text-muted-foreground">{Number(m.slice(-2))}월</div>
            <strong className={s.input.months[i] ? 'text-lg tabular-nums' : 'text-lg text-accent'}>
              {s.input.months[i]}건
            </strong>
          </li>
        ))}
      </ol>
      {!s.eligible && (
        <div className="space-y-1 text-sm">
          <p>분석하려면 매달 1건 이상, 총 15건의 일기가 필요해요.</p>
          {!!s.missing.length && (
            <p className="font-bold text-accent">기록이 없는 달 · {s.missing.map(monthName).join(', ')}</p>
          )}
          {!!s.needed && <p className="font-bold text-accent">총 15건까지 {s.needed}건 더 필요해요.</p>}
        </div>
      )}
      {mode !== 'off' && !enabled && s.eligible && (
        <p className="text-sm">설정에서 AI 기능을 켜면 소비 성향 분석을 요청할 수 있어요.</p>
      )}
      <LocalStats summary={s} />
      {outdated && (
        <p className="text-sm text-accent" role="status">
          기록이 바뀌어 이전 분석을 지웠어요.{s.eligible ? ' 다시 요청하면 새 결과로 갱신해요.' : ''}
        </p>
      )}
      {report && entry ? (
        <Report summary={report.summary} result={report.result} entry={entry} />
      ) : (
        enabled &&
        s.eligible && (
          <AiRequest
            feature="analysis"
            source={end.slice(0, 7)}
            sourceIds={s.sourceIds}
            period={end}
            input={s.input}
            action={outdated ? '소비 성향 다시 분석하기' : '소비 성향 분석 요청'}
            fallback={<p className="text-sm">위에서 기간 통계와 원본 일기를 확인할 수 있어요.</p>}
          >
            {() => null}
          </AiRequest>
        )
      )}
    </div>
  )
}

function PastMonth({ entry, today }: { entry: AiResult; today: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-t border-dashed border-border">
      <button
        type="button"
        className="flex min-h-12 w-full items-center justify-between text-left font-bold"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {monthName(entry.source)} 분석{!entry.result ? ' · 기록 변경' : ''}
        <span aria-hidden>{open ? '−' : '+'}</span>
      </button>
      {open && entry.through && (
        <div className="pb-4">
          <Period end={entry.through} entry={entry} enabled today={today} />
        </div>
      )}
    </div>
  )
}

export function AnalysisPanel() {
  const { data, mode } = useMul()
  const today = useToday()
  const current = today.slice(0, 7)
  const enabled = mode !== 'off' && data.settings.aiEnabled
  const entries = enabled
    ? (data.aiResults ?? []).filter(
        (e) =>
          e.feature === 'analysis' &&
          e.mode === mode &&
          e.through &&
          e.source === e.through.slice(0, 7) &&
          e.through <= today,
      )
    : []
  const previous = entries.filter((e) => e.source < current).sort((a, b) => b.source.localeCompare(a.source))
  return (
    <section aria-labelledby="monthly-heading" className="space-y-4 [overflow-wrap:anywhere]">
      <h2 id="monthly-heading" className="text-xl font-black">
        {enabled ? '월별 소비 성향' : '최근 3개월 기록'}
      </h2>
      <Period
        key={today}
        end={today}
        entry={entries.find((e) => e.source === current)}
        today={today}
        enabled={enabled}
      />
      {!!previous.length && (
        <div className="space-y-2">
          <h3 className="font-bold">지난달까지의 분석</h3>
          {previous.map((e) => (
            <PastMonth key={e.source} entry={e} today={today} />
          ))}
        </div>
      )}
    </section>
  )
}
