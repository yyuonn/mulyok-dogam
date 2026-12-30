'use client'

import { formatDate, won } from '@/lib/mul/format'
import { computeStats, newestCriteria } from '@/lib/mul/selectors'
import { AnalysisPanel } from '../monthly-analysis'
import { useMul } from '@/lib/mul/store'
import type { Category, Diary } from '@/lib/mul/types'
import { DeleteRecord } from '../delete-record'
import { PaperButton } from '../primitives'

function average(value: number | null) {
  return value === null ? '평가 없음' : `${value.toFixed(1)}점`
}

function Originals({ items, showReview = false }: { items: Diary[]; showReview?: boolean }) {
  const { push } = useMul()
  return (
    <ul className="divide-y divide-dashed divide-border">
      {items.map((d) => (
        <li key={d.id}>
          <button
            type="button"
            className="flex w-full flex-col gap-1 py-3 text-left hover:bg-muted [overflow-wrap:anywhere]"
            onClick={() => push({ name: 'diaryDetail', id: d.id })}
          >
            <span className="text-xs text-muted-foreground">
              {formatDate(d.date)} · {d.category}
            </span>
            <span className="flex w-full flex-wrap items-baseline justify-between gap-x-2 font-bold">
              <span>{d.title}</span>
              <span className="text-sm text-primary tabular-nums">
                {won(d.price)} · {d.rating === null ? '평가 전' : d.rating + '점'} ›
              </span>
            </span>
            {showReview && (
              <span className="mt-1 text-[15px] leading-relaxed whitespace-pre-wrap">{d.review}</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  )
}

export function CategoryScreen({ category }: { category: Category }) {
  const { data } = useMul()
  const group = computeStats(data).byCategory.find((row) => row.category === category)!
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl font-black">{category} 구매 일기</h2>
      <div className="rounded-2xl bg-muted px-4 py-3 tabular-nums">
        <p className="font-bold">
          구매 {group.count}건 · {won(group.spend)}
        </p>
        <p className="mt-1 text-sm">
          평가 {group.ratedCount}건 ·{' '}
          {group.avg === null ? '아직 평가가 없어요.' : '평균 ' + average(group.avg)}
        </p>
      </div>
      {group.count ? (
        <Originals items={group.items} />
      ) : (
        <p className="py-4 text-muted-foreground">아직 이 분야에 저장한 구매 일기가 없어요.</p>
      )}
    </section>
  )
}

function Reviews({ label, items }: { label: string; items: Diary[] }) {
  return (
    <details className="border-b border-border">
      <summary className="min-h-11 cursor-pointer py-3 font-bold text-primary">
        {label} 후기 · {items.length}건
      </summary>
      {items.length ? (
        <Originals items={items} showReview />
      ) : (
        <p className="pb-4 text-sm text-muted-foreground">이 점수에 남긴 후기가 없어요.</p>
      )}
    </details>
  )
}

function CriteriaList() {
  const { data, push } = useMul()
  return (
    <section aria-labelledby="rec-crit">
      <h2 id="rec-crit" className="mb-3 text-xl font-black">
        내 기준
      </h2>
      {!data.criteria.length && (
        <p className="text-sm text-muted-foreground">
          일기 원본에서 ‘내 기준으로 남기기’를 누르면 여기에 모여요.
        </p>
      )}
      <ul className="divide-y divide-border">
        {newestCriteria(data.criteria).map((c) => {
          const source = data.diaries.find((d) => !d.draft && d.id === c.sourceDiaryId)
          return (
            <li key={c.id} className="mb-4 rounded-2xl bg-muted px-3 py-2">
              <p className="text-xs font-bold text-muted-foreground">
                {c.category} · {new Date(c.updatedAt ?? c.createdAt).toLocaleDateString('ko-KR')}{' '}
                {c.updatedAt ? '수정' : '작성'}
              </p>
              <p className="mt-1 font-hand text-2xl leading-snug">{c.text}</p>
              {source ? (
                <button
                  type="button"
                  className="min-h-11 text-left text-sm font-bold text-primary underline underline-offset-4"
                  onClick={() => push({ name: 'diaryDetail', id: source.id })}
                >
                  출처 일기 · {source.title} · {formatDate(source.date)}
                </button>
              ) : (
                <p className="my-2 text-sm text-muted-foreground">출처 삭제됨</p>
              )}
              <div className="grid grid-cols-2 gap-2 border-t border-dashed border-border">
                <PaperButton variant="quiet" onClick={() => push({ name: 'criterionEdit', id: c.id })}>
                  기준 수정
                </PaperButton>
                <DeleteRecord kind="기준" id={c.id} />
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function RecordsPanel() {
  const { data, push } = useMul()
  const stats = computeStats(data)
  return (
    <div className="flex flex-col gap-7 [overflow-wrap:anywhere]">
      <section aria-labelledby="rec-cat" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
          <h2 id="rec-cat" className="text-xl font-black">
            분야별 구매
          </h2>
          <p className="text-sm">
            총 지출 <span className="text-lg font-black tabular-nums">{won(stats.spend)}</span>
          </p>
        </div>
        <table className="w-full table-fixed border-y border-border text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border text-right text-xs text-muted-foreground">
              <th scope="col" className="w-[21%] py-2 text-left">
                분야
              </th>
              <th scope="col" className="w-[13%]">
                구매
              </th>
              <th scope="col" className="w-[33%]">
                지출
              </th>
              <th scope="col">평가 · 평균</th>
            </tr>
          </thead>
          <tbody>
            {stats.byCategory.map((r) => (
              <tr key={r.category} className="border-b border-dashed border-border text-right">
                <th scope="row" className="text-left">
                  <button
                    type="button"
                    className="min-h-11 w-full text-left font-bold text-primary underline underline-offset-4"
                    onClick={() => push({ name: 'category', category: r.category })}
                  >
                    {r.category}
                  </button>
                </th>
                <td>{r.count}건</td>
                <td className={r.spend >= 100_000_000 ? 'text-xs tracking-tight' : undefined}>{won(r.spend)}</td>
                <td>{r.ratedCount ? r.ratedCount + '건 · ' + average(r.avg) : '평가 없음'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border text-right font-bold">
              <th scope="row" className="py-3 text-left">
                전체
              </th>
              <td>{stats.bought.length}건</td>
              <td className={stats.spend >= 100_000_000 ? 'text-xs tracking-tight' : undefined}>{won(stats.spend)}</td>
              <td>
                {stats.ratedCount}건 · {average(stats.avg)}
              </td>
            </tr>
          </tfoot>
        </table>
        <p className="text-xs leading-relaxed text-muted-foreground">
          분야를 누르면 구매 일기가 열려요. 평균은 점수를 남긴 구매만으로 계산해요.
        </p>
      </section>

      <section aria-labelledby="rec-notes">
        <h2 id="rec-notes" className="mb-3 text-xl font-black">
          구매 당시 감정과 만족도
        </h2>
        {!stats.byFeeling.length && (
          <p className="mb-3 text-sm text-muted-foreground">
            구매 일기에 감정을 남기면 여기서 만족도를 비교할 수 있어요.
          </p>
        )}
        {stats.byFeeling.map((group) => (
          <details key={group.feeling} className="border-b border-dashed border-border">
            <summary className="min-h-11 cursor-pointer py-3 text-sm">
              <strong>{group.feeling}</strong> · 구매 {group.count}건 · 평가 {group.ratedCount}건 ·{' '}
              {average(group.avg)}
            </summary>
            <Originals items={group.items} />
          </details>
        ))}
      </section>

      <section aria-labelledby="review-bands">
        <h2 id="review-bands" className="text-xl font-black">
          평점별 후기
        </h2>
        <p className="mt-1 mb-2 text-xs text-muted-foreground">
          3점도 평균에 포함돼요. 모든 후기는 분야별 일기에서 볼 수 있어요.
        </p>
        <Reviews label="4~5점" items={stats.highReviews} />
        <Reviews label="1~2점" items={stats.lowReviews} />
      </section>
      <AnalysisPanel />
      <CriteriaList />
    </div>
  )
}
