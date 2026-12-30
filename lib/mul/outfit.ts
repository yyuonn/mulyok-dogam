export const outfitParts = {
  hat: { none: '없음', beret: '베레모', grad: '학사모', crown: '왕관', party: '고깔', flower: '꽃핀' },
  eyes: { none: '없음', round: '동그란 안경', square: '네모 안경', sun: '선글라스', heart: '하트 안경', star: '별 안경' },
  top: { jacket: '재킷', robe: '판사복', hoodie: '후드티', stripe: '줄무늬', hanbok: '한복', overall: '멜빵바지' },
} as const

export type Slot = keyof typeof outfitParts
export type Look = { [K in Slot]: keyof (typeof outfitParts)[K] }
export type Outfit = Partial<Look>

export const ROUND_GLASSES_AT = 3

// The round glasses stay a reward: worn automatically from the third saved diary, unavailable before it.
export function lookFor(outfit: Outfit | undefined, saved: number): Look {
  const unlocked = saved >= ROUND_GLASSES_AT
  const eyes = outfit?.eyes ?? 'round'
  return {
    hat: outfit?.hat ?? 'none',
    top: outfit?.top ?? 'jacket',
    eyes: eyes === 'round' && !unlocked ? 'none' : eyes,
  }
}

// Decoration must never block access to diaries, so unknown values are dropped instead of rejected.
export function cleanOutfit(value: unknown): Outfit | undefined {
  if (!value || typeof value !== 'object') return undefined
  const entries = Object.entries(value).filter(
    ([slot, id]) =>
      Object.hasOwn(outfitParts, slot) && typeof id === 'string' && Object.hasOwn(outfitParts[slot as Slot], id),
  )
  return entries.length ? (Object.fromEntries(entries) as Outfit) : undefined
}
