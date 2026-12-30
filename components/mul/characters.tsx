import type { ReactNode } from 'react'
import { lookFor, type Look, type Slot } from '@/lib/mul/outfit'
import { savedDiaries } from '@/lib/mul/selectors'
import { useMul } from '@/lib/mul/store'
import { isPerson, stickerFaces, stickers, type Sticker, type StickerFace } from '@/lib/mul/stickers'
import { cn } from '@/lib/utils'
import { ChoiceGroup } from './primitives'

const body = 'M152 340Q118 400 124 488H388Q394 400 360 340Z'
const tops: Record<Look['top'], ReactNode> = {
  jacket: (
    <>
      <path d={body} fill="#4b5fa8" />
      <path d="M206 336L256 420L306 336Z" fill="#fffdf6" />
      <path d="M256 420V486" strokeWidth="8" />
      <path d="M256 366l-34-18v38Zm0 0 34-18v38Z" fill="#e0567f" strokeWidth="8" />
    </>
  ),
  robe: (
    <>
      <path d={body} fill="#4a4368" />
      <path d="M222 340L212 488H300L290 340Z" fill="#8a70dc" strokeWidth="8" />
      <path d="M234 346H278L292 402Q256 424 220 402Z" fill="#fffdf6" strokeWidth="8" />
      <path d="M244 370l-4 32m28-32 4 32" strokeWidth="5" />
    </>
  ),
  hoodie: (
    <>
      <path d={body} fill="#7fd3b0" />
      <path d="M170 344Q184 402 256 404Q328 402 342 344Q300 372 256 372T170 344Z" fill="#a8e6cd" strokeWidth="9" />
      <path d="M234 404v34m44-34v34" stroke="#fffdf6" strokeWidth="9" />
    </>
  ),
  stripe: (
    <>
      <path d={body} fill="#fffdf6" />
      <path d="M144 384H368M136 418H376M134 452H378" stroke="#ee7a92" strokeWidth="15" strokeLinecap="butt" />
      <path d={body} />
      <path d="M206 344Q256 392 306 344" strokeWidth="9" />
    </>
  ),
  hanbok: (
    <>
      <path d={body} fill="#ffc2d6" />
      <path d="M130 452H382L388 488H124Z" fill="#5c78c9" strokeWidth="8" />
      <path d="M204 338L262 404M308 338L250 404" strokeWidth="30" />
      <path d="M204 338L262 404M308 338L250 404" stroke="#fffdf6" strokeWidth="15" />
      <path d="M254 402q-26 34-20 78m20-78q26 30 22 70" stroke="#c93a5e" strokeWidth="13" />
    </>
  ),
  overall: (
    <>
      <path d={body} fill="#ffe590" />
      <path d="M188 344L200 400M324 344L312 400" stroke="#4b5fa8" strokeWidth="22" />
      <path d="M188 398H324V488H188Z" fill="#6f8fdc" strokeWidth="9" />
      <g fill="#ffd54a" strokeWidth="5"><circle cx="204" cy="412" r="8" /><circle cx="308" cy="412" r="8" /></g>
    </>
  ),
}

const hats: Record<Look['hat'], ReactNode> = {
  none: null,
  beret: (
    <>
      <path d="M276 26l8-18" />
      <path d="M146 114C116 46 220 14 296 22C388 30 404 88 368 116Q256 82 146 114Z" fill="#e0567f" />
    </>
  ),
  grad: (
    <>
      <path d="M170 76V126Q256 102 342 126V76Z" fill="#33407a" />
      <path d="M256 12L420 62L256 112L92 62Z" fill="#4b5fa8" />
      <path d="M256 62L394 78V122" stroke="#f2b92e" strokeWidth="8" />
      <circle cx="394" cy="128" r="11" fill="#ffd54a" strokeWidth="6" />
    </>
  ),
  crown: (
    <>
      <path d="M166 120L148 30L208 72L256 14L304 72L364 30L346 120Q256 96 166 120Z" fill="#ffd54a" />
      <g strokeWidth="6"><circle cx="256" cy="84" r="12" fill="#e0567f" /><circle cx="204" cy="92" r="9" fill="#7fb4f5" /><circle cx="308" cy="92" r="9" fill="#7fb4f5" /></g>
    </>
  ),
  party: (
    <>
      <path d="M182 118L256 20L330 118Q256 92 182 118Z" fill="#a98cf0" />
      <path d="M222 66L276 98M242 42L306 86" stroke="#ffe590" strokeWidth="10" />
      <path d="M182 118L256 20L330 118Q256 92 182 118Z" />
      <circle cx="256" cy="22" r="16" fill="#ff9db8" strokeWidth="8" />
    </>
  ),
  flower: (
    <g transform="translate(350 104)" strokeWidth="8">
      {[0, 72, 144, 216, 288].map((r) => (
        <circle key={r} cx="0" cy="-26" r="19" fill="#ff9db8" transform={`rotate(${r})`} />
      ))}
      <circle r="15" fill="#ffd54a" />
    </g>
  ),
}

const lens = (shape: ReactNode) => (
  <>
    <g transform="translate(184 212)">{shape}</g>
    <g transform="translate(328 212)">{shape}</g>
  </>
)
const arms = <path d="M84 200l50 10m294-10-50 10m-144 0q22-15 44 0" />
const eyewear: Record<Look['eyes'], ReactNode> = {
  none: null,
  round: <>{arms}{lens(<circle r="50" fill="#fff" fillOpacity=".06" />)}</>,
  square: <>{arms}{lens(<rect x="-50" y="-40" width="100" height="80" rx="16" fill="#fff" fillOpacity=".06" stroke="#b3304f" />)}</>,
  sun: <>{arms}{lens(<><path d="M-52-34H52V-4Q46 42 0 42T-52-4Z" fill="#322b46" /><path d="M-30-14l18 0" stroke="#fff" strokeWidth="9" /></>)}</>,
  heart: <>{arms}{lens(<path d="M0 54C-78 4-56-56 0-26C56-56 78 4 0 54Z" fill="#ff7fa3" fillOpacity=".55" stroke="#c93a5e" />)}</>,
  star: <>{arms}{lens(<path d="M0-62L18-22L60-18L29 12L38 54L0 33L-38 54L-29 12L-60-18L-18-22Z" fill="#ffd54a" fillOpacity=".5" stroke="#b86e00" />)}</>,
}

// Wears the saved outfit unless a look is given, as in the dressing-room thumbnails.
export function Clerk({ look: given, className }: { look?: Look; className?: string }) {
  const { data } = useMul()
  const look = given ?? lookFor(data.outfit, savedDiaries(data).length)
  return (
    <span aria-hidden="true" data-clerk={look.eyes === 'none' ? 'plain' : 'glasses'} className={cn('relative inline-block shrink-0', className)}>
      <svg viewBox="0 0 512 512" className="block w-full" fill="none" stroke="#492c24" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
        <path d="M382 440Q462 440 452 372Q446 338 470 330" strokeWidth="42" />
        <path d="M382 440Q462 440 452 372Q446 338 470 330" stroke="#ffb04f" strokeWidth="22" />
        <path d="M434 430l-14-22m44-24-26 2" strokeWidth="9" />
        <g data-slot="top">{tops[look.top]}</g>
        <circle cx="124" cy="112" r="50" fill="#ffb04f" />
        <circle cx="388" cy="112" r="50" fill="#ffb04f" />
        <g stroke="none" fill="#ffd9c9"><circle cx="126" cy="116" r="26" /><circle cx="386" cy="116" r="26" /></g>
        <path d="M256 70C376 70 440 136 440 220C440 312 366 352 256 352S72 312 72 220C72 136 136 70 256 70Z" fill="#ffb04f" />
        <g stroke="none" fill="#fffdf6">
          <path d="M256 236C322 222 366 262 350 304C336 336 300 346 256 346S176 336 162 304C146 262 190 222 256 236Z" />
          <ellipse cx="178" cy="164" rx="28" ry="15" /><ellipse cx="334" cy="164" rx="28" ry="15" />
        </g>
        <path d="M256 78v50M218 82l8 36M294 82l-8 36M80 196l40 10M76 238l38-2M90 280l34-12M432 196l-40 10M436 238l-38-2M422 280l-34-12" strokeWidth="15" />
        <g stroke="none">
          <ellipse cx="140" cy="258" rx="24" ry="14" fill="#ff9d8a" /><ellipse cx="372" cy="258" rx="24" ry="14" fill="#ff9d8a" />
          <ellipse cx="184" cy="212" rx="18" ry="22" fill="#492c24" /><ellipse cx="328" cy="212" rx="18" ry="22" fill="#492c24" />
          <circle cx="190" cy="204" r="7" fill="#fff" /><circle cx="334" cy="204" r="7" fill="#fff" />
        </g>
        <path d="M236 248Q256 238 276 248L256 268Z" fill="#e8717f" strokeWidth="8" />
        <path d="M256 270v12M222 280q17 24 34 2q17 22 34-2" strokeWidth="9" />
        <g data-slot="hat">{hats[look.hat]}</g>
        <g transform="rotate(-24 110 380)">
          <rect x="102" y="350" width="17" height="116" rx="8" fill="#d99a5b" strokeWidth="9" />
          <rect x="62" y="306" width="97" height="50" rx="12" fill="#d99a5b" strokeWidth="9" />
          <path d="M84 308v46M137 308v46" strokeWidth="8" />
        </g>
        <ellipse cx="136" cy="424" rx="34" ry="29" fill="#ffb04f" />
        <path d="M126 402v14m20-14v14" strokeWidth="8" />
        <g transform="rotate(8 344 420)">
          <rect x="298" y="368" width="92" height="106" rx="10" fill="#b9a2ec" strokeWidth="9" />
          <path d="M316 370v102" strokeWidth="6" />
          <path d="M353 432C330 414 338 396 353 408C368 396 376 414 353 432Z" fill="#fff0f5" stroke="none" />
        </g>
        <ellipse cx="312" cy="446" rx="32" ry="27" fill="#ffb04f" />
        <path d="M302 426v13m20-13v13" strokeWidth="8" />
        <g data-slot="eyes" stroke="#322b46">{eyewear[look.eyes]}</g>
      </svg>
    </span>
  )
}

const face = 'M15 48Q12 22 20 16Q26 12 46 27Q59 24 74 27Q94 12 100 16Q108 22 105 48C122 82 95 97 60 97S-2 82 15 48Z'
const ink = '#492c24'
function Eyes({ mood }: { mood: Sticker }) {
  if (mood === 'love') return (
    <path d="M29 55C29 48 38 47 41 53C44 47 53 48 53 55Q53 62 41 69Q29 62 29 55ZM67 55C67 48 76 47 79 53C82 47 91 48 91 55Q91 62 79 69Q67 62 67 55Z" fill="#f47992" strokeWidth="2.7" />
  )
  if (mood === 'calm') return <path d="M32 57q9 10 18 0m20 0q9 10 18 0" strokeWidth="4.5" />
  if (mood === 'smile') return <path d="M32 61q9-17 18 0m20 0q9-17 18 0" strokeWidth="5" />
  return (
    <>
      {mood === 'cry' && <path d="M33 47q7 1 12-5m30 0q5 6 12 5" />}
      {mood === 'think' && <path d="M32 46l13 4m30-5 11-4" />}
      {mood === 'surprise' && <path d="M35 42l6-3m38 0 6 3" />}
      {[41,79].map(x => (
        <g key={x} transform={mood === 'think' ? 'translate(4 -2)' : undefined} stroke="none">
          <ellipse cx={x} cy="59" rx={mood === 'think' ? 5 : 8} ry={mood === 'think' ? 6 : 9} fill={ink} />
          <circle cx={x+2} cy="56" r={mood === 'think' ? 1.6 : 2.9} fill="white" />
          {mood === 'cry' && <path d={`M${x-6} 66q6-4 12 0v14a6 6 0 0 1-12 0Z`} fill="#84ccfa" stroke="#457ca5" strokeWidth="1.7" />}
        </g>
      ))}
    </>
  )
}

// Each item alone, cropped to where it sits on the tiger.
const itemBox: Record<Slot, string> = { hat: '80 -4 352 172', eyes: '74 132 364 160', top: '112 324 288 172' }

export function OutfitItem({ slot, id }: { slot: Slot; id: string }) {
  const art = (({ hat: hats, eyes: eyewear, top: tops })[slot] as Record<string, ReactNode>)[id]
  return (
    <span aria-hidden="true" className="flex h-12 w-full items-center justify-center rounded-lg bg-[#fffcf7] text-xl font-normal text-[#54576d]">
      <svg viewBox={itemBox[slot]} className={art ? 'h-10 max-w-full' : 'hidden'} fill="none" stroke={ink} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
        <g data-slot={slot} stroke={slot === 'eyes' ? '#322b46' : undefined}>{art}</g>
      </svg>
      {!art && '–'}
    </span>
  )
}

const cheeks = (
  <g stroke="none" fill="#ffb0a7">
    <ellipse cx="30" cy="70" rx="9" ry="5" /><ellipse cx="90" cy="70" rx="9" ry="5" />
  </g>
)
const dogHead = 'M60 20C92 20 104 40 104 62C104 86 84 97 60 97S16 86 16 62C16 40 28 20 60 20Z'
const dogEars = 'M34 25C14 16 3 36 6 58Q9 76 20 71Q29 62 34 25ZM86 25C106 16 117 36 114 58Q111 76 100 71Q91 62 86 25Z'
const rabbitHead = 'M60 34C90 34 104 48 104 66C104 88 84 97 60 97S16 88 16 66C16 48 30 34 60 34Z'
const rabbitEars = 'M26 50C6 30 7 6 19 5C32 4 41 24 41 42ZM94 50C114 30 113 6 101 5C88 4 79 24 79 42Z'
const hair = 'M60 14C94 14 109 38 107 66Q106 88 95 91H25Q14 88 13 66C11 38 26 14 60 14Z'
const shortHair = 'M60 13C90 13 104 32 100 62H20C16 32 30 13 60 13Z'
const ears = 'M22 58C10 54 8 78 24 77ZM98 58C110 54 112 78 96 77Z'
const nose = <path d="M57 63q3-2 6 0l-3 3Z" fill={ink} strokeWidth="2" />

const heads: Record<StickerFace, { skin: string; base: ReactNode; nose: ReactNode }> = {
  cat: {
    skin: '#fffdf6',
    nose,
    base: (
      <>
        <path d={face} stroke="white" strokeWidth="11" fill="white" />
        <path d={face} fill="#fffdf6" />
        <path d="M22 42Q20 29 23 24Q29 25 38 32ZM98 42Q100 29 97 24Q91 25 82 32Z" stroke="none" fill="#ffb8b8" />
        <path d="M6 62l13 3M6 76l13-3m82-8 13-3m-13 11 13 3" strokeWidth="3" />
      </>
    ),
  },
  dog: {
    skin: '#ffe3bd',
    nose: <ellipse cx="60" cy="64" rx="6" ry="4" fill={ink} strokeWidth="1" />,
    base: (
      <>
        <path d={dogHead + dogEars} stroke="white" strokeWidth="11" fill="white" />
        <path d={dogHead} fill="#ffe3bd" />
        <ellipse cx="60" cy="76" rx="23" ry="16" fill="#fffdf6" stroke="none" />
        <path d={dogEars} fill="#c4844f" />
      </>
    ),
  },
  rabbit: {
    skin: '#fff7fb',
    nose: <path d="M56 62q4-2 8 0l-4 4Z" fill="#f47992" strokeWidth="2" />,
    base: (
      <>
        <path d={rabbitHead + rabbitEars} stroke="white" strokeWidth="11" fill="white" />
        <path d={rabbitEars} fill="#fff7fb" />
        <path d="M27 40C15 27 15 14 20 13C27 13 33 25 33 37ZM93 40C105 27 105 14 100 13C93 13 87 25 87 37Z" fill="#ffb8cc" stroke="none" />
        <path d={rabbitHead} fill="#fff7fb" />
      </>
    ),
  },
  woman: {
    skin: '#ffdcc0',
    nose: <path d="M58 65q2 2 4 0" strokeWidth="2.5" />,
    base: (
      <>
        <path d={hair} stroke="white" strokeWidth="11" fill="white" />
        <path d={hair} fill="#7a5240" />
        <path d="M60 27C86 27 97 46 97 64C97 86 80 97 60 97S23 86 23 64C23 46 34 27 60 27Z" fill="#ffdcc0" />
        <path d="M25 48C28 31 43 24 62 25C81 25 92 32 95 48Q85 41 78 31Q56 41 25 48Z" fill="#7a5240" />
      </>
    ),
  },
  man: {
    skin: '#ffdcc0',
    nose: <path d="M58 65q2 2 4 0" strokeWidth="2.5" />,
    base: (
      <>
        <path d={shortHair + ears} stroke="white" strokeWidth="11" fill="white" />
        <path d={ears} fill="#ffdcc0" />
        <path d={shortHair} fill="#54392f" />
        <path d="M60 27C86 27 97 46 97 64C97 86 80 97 60 97S23 86 23 64C23 46 34 27 60 27Z" fill="#ffdcc0" />
<path d="M23 52C22 31 38 21 60 21C82 21 98 31 97 52Q93 41 85 35Q77 41 69 33Q59 41 49 34Q35 38 23 52Z" fill="#54392f" />
      </>
    ),
  },
}

export function Face({ mood, face: kind }: { mood: Sticker; face: StickerFace }) {
  const head = heads[kind]
  return (
    <g stroke={ink} strokeWidth="3.6">
      {head.base}
      {cheeks}
      <Eyes mood={mood} />
      {head.nose}
      {mood === 'smile' || mood === 'love' ? <path d="M51 69Q60 72 69 69Q68 82 60 82T51 69Z" fill="#ff9697" strokeWidth="3" />
        : mood === 'surprise' ? <ellipse cx="60" cy="76" rx="6" ry="7" fill="#ff9a9a" />
        : mood === 'cry' ? <path d="M53 75q7-8 14 0" />
        : <path d="M51 70q4 5 9-2q5 7 9 2" strokeWidth="3" />}
      {mood === 'think' && <path d="M65 97q-4-10 7-15q14-7 15 6q0 8-9 12" fill={head.skin} />}
      {/* The marks would sink into dark hair, so they sit beside it. */}
      <g transform={isPerson(kind) ? 'translate(42 -2)' : undefined}>
      {mood === 'think' && <path d="M52 13C52 1 73 2 68 14Q67 17 61 20V23m0 8v.4" stroke="#9472ee" strokeWidth="5" />}
      {mood === 'surprise' && <path d="M49 19l-3-8m13 6V5m11 13 4-9" stroke="#d96f2a" strokeWidth="5" />}
      {mood === 'calm' && <path d="M51 13q10 1 11 10q-10 1-11-10Zm11 10q1-12 14-14q0 13-14 14Z" fill="#80d4aa" stroke="#26654d" strokeWidth="2" />}
      {mood === 'love' && <path d="M53 13C45 3 60 2 61 9C67 0 77 8 69 15L60 21Z" strokeWidth="2" fill="#ff859e" />}
      </g>
    </g>
  )
}

export function StickerImage({ mood, face: kind = 'cat', className }: { mood: Sticker; face?: StickerFace; className?: string }) {
  return (
    <svg viewBox="0 0 120 112" className={className} role="img" aria-label={stickers[mood] + ' 스티커'} data-face={kind}
      fill="none" stroke={ink} strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.6">
      <Face mood={mood} face={kind} />
    </svg>
  )
}

export function StickerPicker({ value, onChange, face: kind, onFace }: {
  value?: Sticker
  onChange: (m?: Sticker) => void
  face: StickerFace
  onFace: (f: StickerFace) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-bold">오늘의 감정 스티커 <span className="font-normal text-muted-foreground">(선택)</span></legend>
      <div className="mt-2">
        <ChoiceGroup
          legend="스티커 캐릭터"
          name="sticker-face"
          hideLegend
          value={isPerson(kind) ? 'person' : kind}
          onChange={(v) => onFace(v === 'person' ? 'woman' : v)}
          options={[
            { value: 'cat', label: '고양이' },
            { value: 'dog', label: '강아지' },
            { value: 'rabbit', label: '토끼' },
            { value: 'person', label: '사람' },
          ]}
        />
        {isPerson(kind) && (
          <div className="mt-2">
            <ChoiceGroup
              legend="사람 스티커 모습"
              name="sticker-person"
              hideLegend
              value={kind}
              onChange={onFace}
              options={[
                { value: 'woman', label: stickerFaces.woman },
                { value: 'man', label: stickerFaces.man },
              ]}
            />
          </div>
        )}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {(Object.keys(stickers) as Sticker[]).map(mood => (
          <button key={mood} type="button" aria-pressed={value === mood}
            onClick={() => onChange(value === mood ? undefined : mood)}
            className="relative flex flex-col items-center rounded-xl border bg-card px-1 py-2 text-sm font-bold hover:bg-muted aria-pressed:bg-muted aria-pressed:ring-2 aria-pressed:ring-primary">
            {value === mood && <span aria-hidden="true" className="absolute top-0.5 right-1.5 text-primary">✓</span>}
            <StickerImage mood={mood} face={kind} className="w-14 max-w-full" />
            <span aria-hidden="true">{stickers[mood]}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">다시 누르면 떼어져요. 내 일기에만 보여요.</p>
    </fieldset>
  )
}
