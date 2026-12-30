import type { ArtKey } from './types'

const art = (s: string) => s.replace(/^\n/, '').replace(/\n[ \t]*$/, '')

export const ASCII: Record<ArtKey, string> = {
  headphones: art(String.raw`
        .-----------.
      .'             '.
     /                 \
    |                   |
  .-+-.               .-+-.
  |   |               |   |
  |o_o|               |o_o|
  '---'               '---'
`),
  wallet: art(String.raw`
      .-----------.
  ____|  o     o  |___
 |    '-----------.   |
 |               | =o |
 |_______________|____|
`),
  walletGlasses: art(String.raw`
      .-----------.
  ____| (o)---(o) |___
 |    '-----------.   |
 |               | =o |
 |_______________|____|
`),
  tumblerBag: art(String.raw`
    __         __
   |==|      _/  \_
   |oo|     |------o
   |__|     |______|
`),
  lid: art(String.raw`
       ___
  ____|o_o|____
 |----|   |----o
 |_____________|
`),
  bag: art(String.raw`
      _/      \_
  .--'----------'--.
  |   o        o   |
  |       __       |
  |----------------o
  |________________|
`),
  ticket: art(String.raw`
 .-----------------------.
 |  ADMIT ONE  :  No.    |
 |   o     o   :  0012   |
 |     ---     :         |
 '-----------------------'
`),
  box: art(String.raw`
  .-----------.
  |  o     o  |
  |     -     |
  |___________|
`),
  cup: art(String.raw`
    ( ( (
   .-------.
   | o   o |=.
   |   -   | |
   |       |='
   '-------'
`),
  zipper: art(String.raw`
 =|=|=|=|=|=|=|=|=.
                  |
               .--+--.
               | o_o |
               |     |
               '--o--'
`),
  piggy: art(String.raw`
        ____
   .--''    ''--.__
  /  o    ___     =)
 |       [___]     |
  '-.___________.-'
     ||       ||
`),
}
