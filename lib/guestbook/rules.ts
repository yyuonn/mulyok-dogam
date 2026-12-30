import { fullName } from '../ai/contracts'

export interface Entry {
  id: number
  message: string
  createdAt: string
}

export const MESSAGE_LIMIT = 100
export const LIST_LIMIT = 50

// The browser and the server run the same check. Length counts characters the way Postgres does.
export function checkMessage(raw: string): { message: string } | { error: string } {
  const message = raw
    .normalize('NFC')
    .replace(/[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!message) return { error: '남길 말을 적어 주세요.' }
  if ([...message].length > MESSAGE_LIMIT) return { error: `${MESSAGE_LIMIT}자까지 쓸 수 있어요.` }
  const text = message.normalize('NFKC')
  if (/https?:|www\.|[a-z0-9-]+\.(?:com|net|org|kr|io|me|co|app|link|shop|xyz|site|gg|ly)(?![a-z])/i.test(text))
    return { error: '링크는 남길 수 없어요.' }
  if (/@|\d{7,}|0\d{1,2}[\s.)\-]*\d{3,4}[\s.\-]*\d{4}|\d{2,6}-\d{2,6}-\d{3,}/.test(text) || fullName.test(text))
    return { error: '연락처나 이름으로 보이는 내용은 빼 주세요.' }
  return { message }
}
