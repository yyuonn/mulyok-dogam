import type { ReactNode } from 'react'
import type { WorldId } from '@/lib/mul/types'
import { Clerk, Face } from './characters'

const ink = '#492c24'

function House({ x, y, wall, roof }: { x: number; y: number; wall: string; roof: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M6 28H58V68H6Z" fill={wall} /><path d="M0 30L32 2L64 30Z" fill={roof} />
      <path d="M26 68V48Q32 40 38 48V68Z" fill="#fffdf6" /><rect x="12" y="36" width="9" height="9" fill="#ffe590" /><rect x="43" y="36" width="9" height="9" fill="#ffe590" />
    </g>
  )
}

const tree = (x: number, y: number) => (
  <g transform={`translate(${x} ${y})`}><path d="M0 14V34" strokeWidth="5" /><circle r="16" fill="#80d4aa" /></g>
)

function Flask({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-6-34V-18L-20 8Q-22 14-15 14H15Q22 14 20 8L6-18V-34Z" fill="#fffdf6" />
      <path d="M-13-4L-20 8Q-22 14-15 14H15Q22 14 20 8L13-4Z" fill={fill} /><path d="M-10-34H10" strokeWidth="5" />
    </g>
  )
}

const frame = (x: number, y: number, art: ReactNode) => (
  <g transform={`translate(${x} ${y})`}><rect width="58" height="48" rx="3" fill="#e5ae3c" /><rect x="7" y="7" width="44" height="34" fill="#fffdf6" />{art}</g>
)

const scenes: Record<WorldId, ReactNode> = {
  court: (
    <>
      <rect width="340" height="180" fill="#c9dfff" stroke="none" />
      <path d="M0 0H340V16Q306 34 272 16Q238 34 204 16Q170 34 136 16Q102 34 68 16Q34 34 0 16Z" fill="#8fb4f0" />
      {[26, 76, 238, 288].map((x) => (
        <g key={x} transform={`translate(${x} 0)`} fill="#fffdf6"><path d="M3 54H23V148H3Z" /><rect x="-3" y="44" width="32" height="11" rx="3" /><path d="M10 62V142M16 62V142" stroke="#c9cfe0" /></g>
      ))}
      <path d="M-4 148H344V184H-4Z" fill="#d99a5b" /><path d="M0 160H340" stroke="#b97a40" />
    </>
  ),
  lab: (
    <>
      <rect width="340" height="180" fill="#c0ead6" stroke="none" />
      <path d="M12 58H108M232 58H328" strokeWidth="6" />
      <rect x="22" y="28" width="20" height="28" rx="4" fill="#ffd0e1" /><rect x="50" y="20" width="16" height="36" rx="4" fill="#8fb4f0" /><rect x="76" y="32" width="22" height="24" rx="4" fill="#ffe590" />
      <rect x="244" y="22" width="18" height="34" rx="4" fill="#c9b6ff" /><rect x="272" y="32" width="22" height="24" rx="4" fill="#ffb3c9" /><path d="M306 56V36m0 6q-12 0-10-12q11 1 10 12q0-14 12-14q1 13-12 14" fill="#80d4aa" />
      <path d="M126 150Q124 108 170 108T214 150Z" fill="#fffdf6" /><path d="M156 112L170 128L184 112M170 128V150" />
      <g transform="translate(115 16) scale(.92)"><Face mood="smile" face="rabbit" /><path d="M20 50H100" strokeWidth="5" /><circle cx="42" cy="58" r="15" fill="#bfe3ff" fillOpacity=".45" /><circle cx="78" cy="58" r="15" fill="#bfe3ff" fillOpacity=".45" /></g>
      <path d="M-4 148H344V184H-4Z" fill="#fffdf6" /><Flask x={62} y={133} fill="#ff9fba" /><Flask x={106} y={133} fill="#8fb4f0" />
      <path d="M236 148H290M262 148V136M250 136H282M272 134Q292 116 268 98" strokeWidth="6" /><path d="M250 88L262 80L276 106L264 113Z" fill="#c9b6ff" />
      <g fill="#fffdf6" strokeWidth="2.5"><circle cx="62" cy="88" r="5" /><circle cx="72" cy="76" r="3.5" /><circle cx="106" cy="84" r="4" /></g>
    </>
  ),
  village: (
    <>
      <rect width="340" height="180" fill="#ffd9e7" stroke="none" />
      <g fill="#fffdf6" stroke="none"><ellipse cx="60" cy="34" rx="30" ry="11" /><ellipse cx="78" cy="26" rx="18" ry="12" /><ellipse cx="270" cy="30" rx="30" ry="11" /><ellipse cx="254" cy="23" rx="17" ry="11" /></g>
      <path d="M-6 132Q80 96 170 118T346 126V186H-6Z" fill="#c0ead6" />
      <House x={20} y={58} wall="#ffe9c9" roof="#ee7a92" /><House x={254} y={58} wall="#e9e2ff" roof="#8fb4f0" />{tree(104, 98)}{tree(236, 100)}
      <path d="M124 184Q122 122 170 122T216 184Z" fill="#8fb4f0" /><path d="M140 130L196 184" stroke="#ffd66b" strokeWidth="11" /><circle cx="176" cy="164" r="6" fill="#ee6a82" />
      <g transform="translate(114 28) scale(.94)"><Face mood="smile" face="dog" /><path d="M36 22L42-2H78L84 22Z" fill="#583d99" /><path d="M24 22H96" strokeWidth="7" /></g>
      <rect x="262" y="146" width="34" height="26" rx="2" fill="#efc48f" /><path d="M279 146V156" stroke="#fffdf6" strokeWidth="6" />
    </>
  ),
  museum: (
    <>
      <rect width="340" height="180" fill="#ffe590" stroke="none" />
      <path d="M170-4L64 148H276Z" fill="#fff8da" stroke="none" />
      {frame(20, 32, <path d="M10 38L22 20L32 31L38 24L48 38Z" fill="#80d4aa" strokeWidth="2.5" />)}
      {frame(262, 32, <path d="M29 36Q14 25 20 17Q26 13 29 20Q32 13 38 17Q44 25 29 36Z" fill="#ff859e" strokeWidth="2.5" />)}
      <path d="M-4 148H344V184H-4Z" fill="#c98a4b" />
      <path d="M122 184Q120 122 170 122T218 184Z" fill="#7a4b00" /><path d="M152 124L170 144L188 124Z" fill="#fffdf6" /><path d="M170 146l-15-8v17Zm0 0 15-8v17Z" fill="#ee6a82" />
      <g transform="translate(113 30) scale(.95)"><Face mood="calm" face="cat" /></g>
      <g fill="#fffdf6"><path d="M34 122H78V174H34Z" /><rect x="28" y="114" width="56" height="10" rx="3" /></g><path d="M44 112Q42 96 56 92Q70 96 68 112Z" fill="#8fb4f0" /><path d="M56 92V84" />
      <path d="M262 174V136M314 174V136" strokeWidth="6" /><path d="M262 140Q288 164 314 140" stroke="#c93a5e" strokeWidth="6" /><circle cx="262" cy="132" r="6" fill="#ffd66b" /><circle cx="314" cy="132" r="6" fill="#ffd66b" />
    </>
  ),
  inner: (
    <>
      <rect width="340" height="180" fill="#322a63" stroke="none" />
      <path d="M284 22A32 32 0 1 0 306 74A27 27 0 0 1 284 22Z" fill="#ffe590" />
      <g stroke="#ffe9a8" strokeWidth="3.5"><path d="M40 30v10m-5-5h10M104 22v6m-3-3h6M222 32v8m-4-4h8M64 82v6m-3-3h6M314 104v8m-4-4h8" /><path d="M20 62v.1M128 52v.1M208 74v.1M246 110v.1" strokeWidth="5" /></g>
      <path d="M-6 146Q60 122 130 142T346 134V186H-6Z" fill="#544c85" stroke="none" /><path d="M-6 164Q90 144 180 160T346 156V186H-6Z" fill="#7568b3" stroke="none" />
      <path d="M120 154V96C120 34 220 34 220 96V154Q211 168 202 155Q194 168 186 155Q178 168 170 155Q162 168 154 155Q146 168 138 155Q129 168 120 154Z" fill="#f5f1ff" />
      <path d="M121 116Q106 114 104 126Q108 134 122 128M219 116Q234 114 236 126Q232 134 218 128" fill="#f5f1ff" />
      <g stroke="none"><ellipse cx="152" cy="92" rx="6" ry="8" fill={ink} /><ellipse cx="188" cy="92" rx="6" ry="8" fill={ink} /><circle cx="154" cy="89" r="2.5" fill="#fff" /><circle cx="190" cy="89" r="2.5" fill="#fff" /><ellipse cx="140" cy="106" rx="8" ry="5" fill="#ffb3cf" /><ellipse cx="200" cy="106" rx="8" ry="5" fill="#ffb3cf" /></g>
      <path d="M164 104q6 6 12 0" /><path d="M170 146Q148 130 156 120Q165 115 170 125Q175 115 184 120Q192 130 170 146Z" fill="#ff859e" />
    </>
  ),
}

export function WorldScene({ id }: { id: WorldId }) {
  return (
    <div aria-hidden="true" data-scene={id} className="relative overflow-hidden rounded-2xl">
      <svg viewBox="0 0 340 180" className="block w-full" fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        {scenes[id]}
      </svg>
      {id === 'court' && <Clerk className="absolute bottom-[3%] left-1/2 w-[46%] -translate-x-1/2" />}
    </div>
  )
}

const buildings = {
  court: <><path d="M10 26L40 8L70 26Z" fill="#8fb4f0" /><path d="M16 28H64V56H16Z" fill="#fffdf6" /><path d="M26 32V52M40 32V52M54 32V52" strokeWidth="5" stroke="#8fb4f0" /><path d="M8 57H72" strokeWidth="6" /></>,
  diary: <><path d="M16 30H64V58H16Z" fill="#ffe9c9" /><path d="M8 32L40 6L72 32Z" fill="#ee7a92" /><path d="M33 58V43Q40 36 47 43V58Z" fill="#fffdf6" /></>,
  dex: <><path d="M12 24H68V58H12Z" fill="#ffe590" /><path d="M8 24Q40-4 72 24Z" fill="#e5ae3c" /><path d="M32 58V38H48V58Z" fill="#fffdf6" /><path d="M20 34v12m40-12v12" strokeWidth="5" /></>,
}

export function Building({ id }: { id: keyof typeof buildings }) {
  return (
    <svg viewBox="0 0 80 64" aria-hidden="true" className="mx-auto mb-1.5 h-14" fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      {buildings[id]}
    </svg>
  )
}
