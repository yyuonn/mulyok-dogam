import type { ReactNode } from 'react'
import type { ItemKind } from '@/lib/mul/items'
import { cn } from '@/lib/utils'

const ink = '#492c24'
export type ArtKind = ItemKind | 'piggy' | 'zipper' | 'lid' | 'tumblerBag'

function Smile({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g stroke="none">
        <circle cx="-10" r="3" fill={ink} /><circle cx="10" r="3" fill={ink} />
        <ellipse cx="-17" cy="6" rx="4.5" ry="2.8" fill="#ff8f94" /><ellipse cx="17" cy="6" rx="4.5" ry="2.8" fill="#ff8f94" />
      </g>
      <path d="M-4.5 4q4.5 4.5 9 0" strokeWidth="2.8" />
    </g>
  )
}

/** A thin part drawn as outline plus colour, so it stays visible on dark paper. */
function Tube({ d, fill, w = 6 }: { d: string; fill: string; w?: number }) {
  return <><path d={d} strokeWidth={w + 7} /><path d={d} stroke={fill} strokeWidth={w} /></>
}

const bag = (
  <>
    <Tube d="M43 36V27Q43 13 60 13T77 27V36" fill="#5f86d6" />
    <rect x="20" y="31" width="80" height="60" rx="16" fill="#8fb4f0" />
    <path d="M34 45H86" stroke="#fffdf6" strokeWidth="5" />
    <path d="M78 45v9" stroke="#ffd66b" strokeWidth="5" />
    <Smile x={60} y={66} />
  </>
)

const arts: Record<ArtKind, ReactNode> = {
  bag,
  clothes: (
    <>
      <path d="M44 14L20 26L9 50L28 58L32 51V90H88V51L92 58L111 50L100 26L76 14Q60 32 44 14Z" fill="#ffb3c9" />
      <path d="M32 78H88" stroke="#fffdf6" strokeWidth="6" />
      <Smile x={60} y={56} />
    </>
  ),
  shoes: (
    <>
      <path d="M14 34Q30 46 46 26L70 52Q82 60 98 62Q110 66 108 82H14Z" fill="#a8e6cd" />
      <path d="M54 36l-8 8m17 2-8 8" stroke="#fffdf6" strokeWidth="5" />
      <rect x="10" y="77" width="101" height="13" rx="6.5" fill="#fffdf6" />
      <Smile x={40} y={62} s={0.8} />
    </>
  ),
  wallet: (
    <>
      <path d="M26 30L84 14Q92 13 92 22V32" fill="#a8e6cd" />
      <rect x="14" y="28" width="90" height="60" rx="13" fill="#e0a36c" />
      <rect x="80" y="47" width="31" height="22" rx="9" fill="#ffd66b" /><circle cx="92" cy="58" r="2.5" fill={ink} />
      <Smile x={46} y={58} />
    </>
  ),
  headphones: (
    <>
      <Tube d="M22 60V52C22 4 98 4 98 52V60" fill="#8fb4f0" w={8} />
      <rect x="8" y="48" width="29" height="42" rx="13" fill="#ffb3c9" /><rect x="83" y="48" width="29" height="42" rx="13" fill="#ffb3c9" />
      <Smile x={22} y={68} s={0.52} /><Smile x={98} y={68} s={0.52} />
      <path d="M55 70V50l14-4v20" stroke="#9472ee" strokeWidth="5" />
      <g stroke="none" fill="#9472ee"><circle cx="50" cy="71" r="6" /><circle cx="64" cy="67" r="6" /></g>
    </>
  ),
  phone: (
    <>
      <rect x="33" y="7" width="54" height="86" rx="12" fill="#c9b6ff" />
      <rect x="40" y="17" width="40" height="58" rx="5" fill="#fffdf6" strokeWidth="3" />
      <path d="M55 84h10" /><Smile x={60} y={45} s={0.8} />
    </>
  ),
  laptop: (
    <>
      <rect x="22" y="13" width="76" height="58" rx="9" fill="#8fb4f0" />
      <rect x="30" y="21" width="60" height="42" rx="4" fill="#fffdf6" strokeWidth="3" />
      <path d="M10 72H110L104 88H16Z" fill="#c9dfff" /><path d="M50 79h20" strokeWidth="3" />
      <Smile x={60} y={40} />
    </>
  ),
  camera: (
    <>
      <path d="M40 30L47 15H73L80 30Z" fill="#fffdf6" />
      <rect x="12" y="27" width="96" height="62" rx="14" fill="#ffd66b" />
      <circle cx="60" cy="58" r="23" fill="#fffdf6" /><circle cx="60" cy="58" r="14" fill="#8fb4f0" />
      <circle cx="55" cy="53" r="4" fill="#fff" stroke="none" /><path d="M92 40h5" stroke="#e0567f" strokeWidth="6" />
      <g stroke="none"><circle cx="24" cy="58" r="3" fill={ink} /><circle cx="96" cy="58" r="3" fill={ink} /></g>
    </>
  ),
  cake: (
    <>
      <rect x="18" y="44" width="84" height="46" rx="8" fill="#ffe2a6" />
      <path d="M18 54Q18 30 60 30T102 54Q95 65 88 55Q81 65 74 55Q67 65 60 55Q53 65 46 55Q39 65 32 55Q25 65 18 54Z" fill="#ffd0e1" />
      <path d="M60 32Q44 22 51 13Q60 7 69 13Q76 22 60 32Z" fill="#ee6a82" /><path d="M60 12q-1-6 5-7" stroke="#2f8a66" strokeWidth="5" />
      <Smile x={60} y={73} />
    </>
  ),
  cup: (
    <>
      <path d="M42 23q-6-6 0-13M64 23q-6-6 0-13" stroke="#aab0c9" strokeWidth="4.5" />
      <Tube d="M82 46H90Q102 46 102 57T90 69H80" fill="#ffb3c9" />
      <path d="M22 33H86V70Q86 91 66 91H42Q22 91 22 70Z" fill="#ffb3c9" />
      <path d="M22 43H86" stroke="#fffdf6" strokeWidth="5" /><Smile x={54} y={64} />
    </>
  ),
  meal: (
    <>
      <Tube d="M78 30L106 9M70 27L95 5" fill="#d99a5b" w={3} />
      <path d="M20 52Q24 22 58 22T98 52Z" fill="#fffdf6" />
      <path d="M12 50H108Q106 91 60 91T12 50Z" fill="#8fb4f0" /><Smile x={60} y={67} />
    </>
  ),
  ticket: (
    <>
      <g transform="rotate(-7 60 56)">
        <path d="M10 28H110V47A10 10 0 0 0 110 67V86H10V67A10 10 0 0 0 10 47Z" fill="#ffd66b" />
        <path d="M83 33V82" strokeDasharray="1 8" /><path d="M96 65Q85 56 89 50Q93 46 96 52Q99 46 103 50Q107 56 96 65Z" fill="#ee6a82" strokeWidth="2.6" />
        <Smile x={48} y={56} />
      </g>
    </>
  ),
  paint: (
    <>
      <path d="M56 18C90 16 110 34 110 55C110 72 94 73 85 71C75 69 71 76 75 83C77 91 68 92 60 92C30 92 9 77 9 55C9 33 28 19 56 18Z" fill="#f3cb9a" />
      <g strokeWidth="2.6"><circle cx="31" cy="40" r="7" fill="#ee6a82" /><circle cx="52" cy="31" r="7" fill="#ffd66b" /><circle cx="75" cy="34" r="7" fill="#80d4aa" /><circle cx="93" cy="50" r="7" fill="#8fb4f0" /></g>
      <Smile x={45} y={65} />
      <Tube d="M88 88L108 14" fill="#9472ee" w={4} /><path d="M105 18Q104 6 113 3Q117 12 111 20Z" fill="#ee6a82" />
    </>
  ),
  yarn: (
    <>
      <path d="M82 80Q100 94 112 82" stroke="#a98df0" strokeWidth="5" />
      <Tube d="M70 36L100 8M50 34L22 8" fill="#ffd66b" w={4} />
      <circle cx="58" cy="56" r="36" fill="#c9b6ff" />
      <path d="M30 42Q52 22 80 32M26 52Q50 32 88 42M38 86Q64 90 88 70" stroke="#9472ee" /><Smile x={57} y={62} />
    </>
  ),
  game: (
    <>
      <path d="M36 26H84Q105 26 109 60Q113 88 99 88Q90 88 81 73H39Q30 88 21 88Q7 88 11 60Q15 26 36 26Z" fill="#c9b6ff" />
      <path d="M31 38v14m-7-7h14" stroke="#fffdf6" strokeWidth="6" />
      <g strokeWidth="2.6"><circle cx="85" cy="40" r="5" fill="#ffd66b" /><circle cx="95" cy="50" r="5" fill="#ee6a82" /></g><Smile x={60} y={56} s={0.9} />
    </>
  ),
  puzzle: (
    <>
      <path d="M22 34H46C36 10 76 10 66 34H90V52C113 44 113 80 90 72V92H22Z" fill="#80d4aa" /><Smile x={56} y={61} />
    </>
  ),
  book: (
    <>
      <path d="M24 12H90Q98 12 98 20V91H32Q20 91 20 80V20Q20 12 24 12Z" fill="#80d4aa" />
      <path d="M98 75H32Q20 75 20 83T32 91H98" fill="#fffdf6" /><path d="M42 24H78" stroke="#fffdf6" strokeWidth="5" /><Smile x={60} y={47} />
    </>
  ),
  plant: (
    <>
      <Tube d="M60 58V34" fill="#3f9c72" w={4} />
      <path d="M60 42Q26 46 22 16Q56 10 60 42Z" fill="#80d4aa" /><path d="M60 38Q64 4 98 12Q96 42 60 38Z" fill="#a8e6cd" />
      <path d="M36 62H84L78 91H42Z" fill="#efa27a" /><rect x="29" y="53" width="62" height="12" rx="5" fill="#f7bd9b" /><Smile x={60} y={76} s={0.75} />
    </>
  ),
  umbrella: (
    <>
      <Tube d="M60 50V80Q60 90 70 90T80 81" fill="#ffd66b" w={4} />
      <path d="M10 54C12 0 108 0 110 54Q102 43 93 54Q85 43 77 54Q68 43 60 54Q52 43 43 54Q35 43 27 54Q18 43 10 54Z" fill="#8fb4f0" />
      <path d="M60 13V6" /><Smile x={60} y={31} />
    </>
  ),
  makeup: (
    <>
      <path d="M48 36V20Q60 6 72 14V36Z" fill="#ee6a82" /><rect x="44" y="34" width="32" height="18" rx="3" fill="#ffd66b" />
      <rect x="36" y="50" width="48" height="42" rx="8" fill="#c9b6ff" /><Smile x={60} y={69} s={0.9} />
    </>
  ),
  box: (
    <>
      <path d="M18 40H102V84Q102 90 96 90H24Q18 90 18 84Z" fill="#efc48f" /><rect x="11" y="24" width="98" height="18" rx="5" fill="#f7d8ae" />
      <path d="M53 25V50l7-5 7 5V25" fill="#ffb3c9" strokeWidth="3" /><Smile x={60} y={68} />
    </>
  ),
  piggy: (
    <>
      <path d="M100 54q12-2 9-12" /><path d="M32 78V92H45V84M74 84V92H87V76" fill="#ffb3c9" />
      <path d="M30 34L28 14L48 25ZM70 25L86 14L85 35Z" fill="#ff9fba" />
      <ellipse cx="58" cy="54" rx="44" ry="33" fill="#ffc6d8" /><path d="M48 29H68" strokeWidth="5" />
      <ellipse cx="58" cy="62" rx="13" ry="9" fill="#ff9fba" />
      <g stroke="none" fill={ink}><circle cx="53" cy="62" r="2.2" /><circle cx="63" cy="62" r="2.2" /><circle cx="37" cy="50" r="3.2" /><circle cx="79" cy="50" r="3.2" /></g>
    </>
  ),
  zipper: (
    <>
      <path d="M6 24H114V76H6Z" fill="#8fb4f0" /><path d="M46 50L114 30V70Z" fill="#fffdf6" />
      <path d="M8 50H46L112 31M46 50L112 69" stroke="#ffd66b" strokeWidth="8" strokeDasharray="4 5" strokeLinecap="butt" />
      <rect x="22" y="30" width="44" height="40" rx="12" fill="#ffd66b" /><Smile x={44} y={48} s={0.75} />
    </>
  ),
  lid: (
    <>
      <path d="M36 52L42 32H78L84 52Z" fill="#a8e6cd" /><rect x="64" y="22" width="14" height="13" rx="4" fill="#fffdf6" />
      <rect x="22" y="50" width="76" height="28" rx="10" fill="#80d4aa" /><Smile x={60} y={62} s={0.85} />
      <path d="M16 90q8-6 16 0t16 0 16 0 16 0 16 0" stroke="#8fb4f0" strokeWidth="5" />
    </>
  ),
  tumblerBag: (
    <>
      <path d="M22 32H68L62 91H28Z" fill="#80d4aa" /><rect x="17" y="20" width="56" height="14" rx="6" fill="#fffdf6" /><path d="M48 20V9l13-4" strokeWidth="5" stroke="#ee6a82" />
      <Smile x={45} y={58} s={0.85} /><g transform="translate(80 0)">{bag}</g>
    </>
  ),
}

export function ItemArt({ kind, className }: { kind: ArtKind; className?: string }) {
  return (
    <svg
      viewBox={kind === 'tumblerBag' ? '0 0 200 98' : '0 0 120 98'}
      aria-hidden="true"
      data-art={kind}
      className={cn('shrink-0', className)}
      fill="none"
      stroke={ink}
      strokeWidth="3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {arts[kind]}
    </svg>
  )
}
