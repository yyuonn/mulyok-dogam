export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`

export const formatDate = (iso: string) => iso.replaceAll('-', '.')

export function todayISO() {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function parsePrice(raw: string): number | null {
  const cleaned = raw.trim()
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(cleaned)) return null
  const n = Number(cleaned.replaceAll(',', ''))
  return Number.isSafeInteger(n) && n >= 1 ? n : null
}
