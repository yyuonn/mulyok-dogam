'use client'

import { ArrowRight } from 'lucide-react'
import { won } from '@/lib/mul/format'
import { getWorld } from '@/lib/mul/sample-data'
import { artFor, computeStats } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import { AsciiArt, PaperButton } from '../primitives'

const scenes = {
  court: {
    tag: '01   /   COURT', role: '지갑 판사', quote: '“구경만 할게요”를 증거로 제출하셨네요.',
    title: '오늘의 재판 일정', action: '재판 시작하기',
    art: String.raw`
           .-=======-.
   [===]  (  -   -  )    _|_
     \\    \___^___/    / | \
      \\___/|  V  |\   (_) (_)
   ____[___]________\_____|___
  |  ====    JUDGE    ====    |
  |___________________________|`,
  },
  lab: {
    tag: '02   /   LAB', role: '물욕 연구원', quote: '실험 대상이 결제 버튼에 접근 중입니다.',
    title: '소비 관찰 일지', action: '연구 기록 보기',
    art: String.raw`
     o        .------.       .
   .  o      ( O--O  )    o
     __       \__o__/       __
    |  |      /| \/ |\     |  |
   /~~~~\    / | +  | \    |oo|
  /_o__o_\    _|____|_     \__/
 ===============================`,
  },
  village: {
    tag: '03   /   VILLAGE', role: '마을 이장', quote: '주민 여러분, 빈 상자도 분리수거 부탁해요.',
    title: '걸어서 세 칸이면 온 동네', action: '오늘의 일기 쓰기',
    art: String.raw`
       _                         _
   .--( )-.      /\          .--(_)
   '------'     /__\   __
       /\       |[]|  /__\     /\
      /__\      |  |  |[]|    /__\
    __ || ______|__|__|__|____ || __
            . . .    (o_o)  [__]
                     /| |\  /__/`,
  },
  museum: {
    tag: '04   /   MUSEUM', role: '지갑 도슨트', quote: '한때 정말 간절했던 것들의 전시관입니다.',
    title: '나의 전시실', action: '전시 관람하기',
    art: String.raw`
               /\
           ___/  \___
       ___/   (**)   \___
   ___/__________________\___
  |_________ MUSEUM _________|
    ||  ||   .----.   ||  ||
    ||  ||   |o  o|   ||  ||
    ||  ||   | || |   ||  ||
  __||__||___|_||_|___||__||__
 /____________________________\ `,
  },
  inner: {
    tag: '05   /   INNER SPACE', role: '마음 유령', quote: '필요했던 건 물건일까, 기분 전환일까?',
    title: '마음의 방', action: '내 마음 들여다보기',
    art: String.raw`
    +                .    _..._
         *---.           / .--'
          \   *         | (    +
   .       +    .---.    \ '--.
               /     \    '---'
        .     | o   o |     *
    *         |   .   |
       .      /_/\/\__\     .`,
  },
}

const buildings = [
  { name: '법원', tab: 'court', art: '   /\\   \n /____\\ \n ||  || \n ====== ' },
  { name: '우리 집', tab: 'diary', art: '   /\\   \n  /  \\  \n /____\\ \n |[]__| ' },
  { name: '박물관', tab: 'dex', art: '  ____  \n /____\\ \n |I||I| \n ====== ' },
] as const

export function HomeScreen() {
  const { data, goTab, push, openFrom, setDexTab, setCourtTab, setDiaryFilter } = useMul()
  const world = getWorld(data.world)
  const id = world.id
  const scene = scenes[id]
  const { saved, spend, bought } = computeStats(data)
  const rated = bought.flatMap(d => d.rating === null ? [] : [d.rating])
  const feeling = saved.find(d => d.feeling || d.retros.length)
  const pending = data.trials.filter(t => !t.decision)
  const draft = data.diaries.find(d => d.draft)
  const latest = saved[0]

  function start() {
    if (id === 'court') {
      setCourtTab('live')
      goTab('court')
    } else if (id === 'village') {
      openFrom('diary', { name: 'diaryEdit' })
    } else if (id === 'inner') {
      setDiaryFilter('all')
      goTab('diary')
    } else {
      setDexTab(id === 'lab' ? 'records' : 'space')
      goTab('dex')
    }
  }

  return (
    <div className="flex flex-col gap-5 break-keep">
      <section className="border-y-2 border-foreground">
        <div className="flex items-center justify-between border-b border-dashed border-border py-2 text-xs font-bold">
          <span className="tracking-widest">물욕도감</span>
          <span className="font-mono text-accent">{scene.tag}</span>
        </div>
        <div className="world-print flex justify-center py-6">
          <pre aria-hidden="true" className="font-mono text-[clamp(13px,4vw,17px)] leading-[1.15] font-bold text-primary">{scene.art.trimEnd().slice(1)}</pre>
        </div>
        <div className="flex items-center gap-3 border-t border-dashed border-border py-3">
          <span className="shrink-0 border border-accent px-2 py-1 text-xs font-bold text-accent">{scene.role}</span>
          <p className="font-hand text-[23px] leading-tight">{scene.quote}</p>
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-black">{scene.title}</h2>
        {id === 'village' && (
          <div className="grid grid-cols-3 divide-x divide-border border-y border-border">
            {buildings.map(b => (
              <button key={b.tab} type="button" className="py-4 font-bold hover:bg-muted" onClick={() => {
                if (b.tab === 'dex') setDexTab('space')
                if (b.tab === 'diary') setDiaryFilter('all')
                goTab(b.tab)
              }}>
                <pre aria-hidden="true" className="mb-2 font-mono text-sm leading-none text-primary">{b.art}</pre>
                {b.name}
              </button>
            ))}
          </div>
        )}
        {id === 'court' && (
          <div className="divide-y divide-dashed divide-border border-y border-border">
            {pending.slice(0, 2).map(t => (
              <button type="button" key={t.id} onClick={() => push({name:'trial', id:t.id})}
                className="flex min-h-12 w-full items-center gap-3 text-left">
                <span className="shrink-0 text-xs font-bold text-accent">{t.isExample ? '예시' : '내 재판'}</span>
                <span className="flex-1 truncate font-bold">{t.title}</span>
                <span className="text-sm">{won(t.price)}</span>
              </button>
            ))}
          </div>
        )}
        {id === 'lab' && (
          <dl className="grid grid-cols-2 divide-x divide-border border-y border-border py-3 text-center">
            <div><dt className="text-sm">구매 {bought.length}건</dt><dd className="break-all text-xl font-black">{won(spend)}</dd></div>
            <div><dt className="text-sm">평가 {rated.length}건</dt><dd className="text-xl font-black">{rated.length ? (rated.reduce((a,b)=>a+b,0)/rated.length).toFixed(1)+'점' : '평가 전'}</dd></div>
          </dl>
        )}
        {id === 'museum' && (latest ? (
          <button type="button" onClick={() => push({name:'diaryDetail', id:latest.id})} className="flex items-center justify-center gap-4 border-b-4 border-foreground bg-muted py-3">
            <AsciiArt art={artFor(latest.title,latest.category)} size="xs" />
            <span className="max-w-[58%] truncate font-bold">{latest.title}<br/><small>{latest.decision === 'bought' ? '샀어요' : '안 샀어요'} · 총 {saved.length}점</small></span>
          </button>
        ) : <p className="border-b-4 border-foreground bg-muted py-4 text-center">현재 전시 중인 작품 〈선반〉 · 작자 미상</p>)}
        {id === 'inner' && (
          <p className="ruled line-clamp-3 break-words leading-8">{feeling ? feeling.retros.at(-1)?.text || feeling.feeling : '아직은 고요해요. 오늘의 마음을 일기에 남겨 보세요.'}</p>
        )}
      </section>
      <div className="flex flex-col gap-1">
        <PaperButton block onClick={start}>{scene.action} <ArrowRight aria-hidden="true" size={18}/></PaperButton>
        {draft && <PaperButton variant="quiet" onClick={() => push({name:'diaryEdit', id:draft.id})}>미완성 일기 이어 쓰기</PaperButton>}
        <PaperButton variant="quiet" onClick={() => openFrom('court',{name:'newTrial'})}>+ 내 고민 올리기</PaperButton>
      </div>
    </div>
  )
}
