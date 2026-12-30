export const stickers = {
  smile: '웃음',
  cry: '울음',
  think: '고민',
  love: '설렘',
  surprise: '놀람',
  calm: '평온',
} as const

export type Sticker = keyof typeof stickers

export const stickerFaces = { cat: '고양이', dog: '강아지', rabbit: '토끼', woman: '여자', man: '남자' } as const

export type StickerFace = keyof typeof stickerFaces

export const isPerson = (face: StickerFace) => face === 'woman' || face === 'man'
