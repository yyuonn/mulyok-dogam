'use client'

import { Clerk } from '../characters'

import { ArrowRight, ChevronRight, CircleUserRound, Compass, MessageCircle, PenLine, Plus } from 'lucide-react'
import { useMul } from '@/lib/mul/store'
import { won } from '@/lib/mul/format'
import { itemFor } from '@/lib/mul/items'
import { ItemArt } from '../item-art'
import { ExampleTag, PaperButton } from '../primitives'

export function MainHome() {
  const { data, login, push, openFrom, goTab, setCourtTab } = useMul()
  const draft = data.diaries.find(d => d.draft)
  const trial = data.trials.find(t => t.owner === 'other' && !t.decision)

  return (
    <div className="flex flex-col gap-5 break-keep">
      <section className="pt-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-[0.18em] text-muted-foreground">지갑 서기의 접수처</span>
          <ExampleTag>접수 중</ExampleTag>
        </div>
        <h2 className="mt-2 text-[clamp(29px,8.6vw,36px)] leading-tight font-black tracking-[-0.055em]">
          이거, <span className="text-primary">살까 말까?</span>
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          고민은 재판소에, 결정은 일기에.<br/>도감에는 나만의 소비 기준이 쌓여요.
        </p>
        <div className="world-print my-4 flex items-center justify-center gap-3 rounded-2xl bg-muted px-3 py-5">
          <Clerk className="w-[38%] max-w-36" />
          <div className="flex flex-col items-start">
          <p className="relative rounded-xl bg-card px-2.5 py-1.5 font-hand text-[clamp(20px,5.6vw,24px)] leading-[1.05]">
            구경만 한다면서요.<br/>저도 일단 앉을게요.
          </p>
            <PaperButton variant="quiet" className="text-sm" onClick={() => push({ name: 'dress' })}>서기 꾸미기</PaperButton>
          </div>
        </div>
        <PaperButton block onClick={() => openFrom('court', { name: 'newTrial' })}>
          <Plus aria-hidden="true" size={18} /> 내 고민 올리기
        </PaperButton>
        <button type="button" className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 text-[15px] font-bold text-primary"
          onClick={() => openFrom('diary', { name: 'diaryEdit', id: draft?.id })}>
          <PenLine size={16} aria-hidden="true" />{draft ? '미완성 일기 이어 쓰기' : '바로 일기 쓰기'}
        </button>
      </section>

      {trial && (
        <section className="border-y border-border">
          <button type="button" className="flex w-full flex-col gap-3 py-3 text-left hover:bg-muted/60"
            onClick={() => { setCourtTab('live'); goTab('court') }}>
            <span className="flex w-full items-center justify-between">
              <span className="text-sm font-black">오늘의 배심원 모집</span>
              <ExampleTag>{trial.isExample ? '예시 재판' : '진행 중'}</ExampleTag>
            </span>
            <span className="flex w-full items-center justify-between gap-2">
              <ItemArt kind={itemFor(trial.title, trial.category)} className="w-16" />
              <span className="flex min-w-0 flex-1 flex-col pl-2">
                <span className="truncate text-base font-black">{trial.title}</span>
                <span className="text-sm tabular-nums text-muted-foreground">{won(trial.price)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-primary">
                {trial.myVote ? '내 투표 보기' : '투표하기'} <ArrowRight size={16} aria-hidden="true" />
              </span>
            </span>
          </button>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <button type="button" className="flex min-h-20 w-full items-center gap-3 rounded-2xl bg-muted px-3 py-3 text-left"
          onClick={() => push({ name: 'world' })}>
          <Compass aria-hidden="true" className="shrink-0 text-primary" size={26} />
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="text-[17px] font-black">내 세계 고르기</span>
            <span className="text-[13px] text-muted-foreground">
              다섯 세계 중 내 취향을 찾아보세요.
            </span>
          </span>
          <ChevronRight aria-hidden="true" size={19} />
        </button>
        <button type="button" className="flex min-h-20 w-full items-center gap-3 rounded-2xl bg-muted px-3 py-3 text-left"
          onClick={() => push({ name: 'guestbook' })}>
          <MessageCircle aria-hidden="true" className="shrink-0 text-primary" size={26} />
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="text-[17px] font-black">방명록</span>
            <span className="text-[13px] text-muted-foreground">이름 없이 한마디 남겨 보세요.</span>
          </span>
          <ChevronRight aria-hidden="true" size={19} />
        </button>
        {login.length > 0 && (
          <button type="button" className="flex min-h-20 w-full items-center gap-3 rounded-2xl bg-muted px-3 py-3 text-left"
            onClick={() => push({ name: 'account' })}>
            <CircleUserRound aria-hidden="true" className="shrink-0 text-primary" size={26} />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[17px] font-black">로그인</span>
              <span className="text-[13px] text-muted-foreground">공개한 글을 어느 기기에서든 관리해요.</span>
            </span>
            <ChevronRight aria-hidden="true" size={19} />
          </button>
        )}
        <p className="text-sm leading-relaxed text-muted-foreground">
          내 기록은 이 브라우저에만 저장돼요. 브라우저 데이터를 지우면 기록도 사라져요. 직접 공개한 고민과 투표, 의견, 방명록 글은 서버에 저장돼요.
        </p>
      </section>
    </div>
  )
}
