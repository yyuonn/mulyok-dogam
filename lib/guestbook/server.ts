import { readBody } from '../ai/server'
import { checkMessage, type Entry } from './rules'

export interface GuestbookStore {
  list(): Promise<Entry[]>
  // Returns null when the same message or too many messages arrived just now.
  add(message: string): Promise<Entry | null>
}

export const reply = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export function sameOrigin(req: Request) {
  const host = req.headers.get('host')
  const origin = req.headers.get('origin')
  return !!origin && ['http://' + host, 'https://' + host].includes(origin)
}

const WAIT = 20_000
// Addresses stay in memory for a few seconds and are never stored. Each server instance keeps its own list,
// so the database also limits how many messages everyone together can leave.
const recent = new Map<string, number>()

export async function listEntries(store: GuestbookStore | null) {
  if (!store) return reply(503, { error: 'unavailable' })
  try {
    return reply(200, { entries: await store.list() })
  } catch (err) {
    console.warn('[guestbook] list', err instanceof Error ? err.name : 'unknown')
    return reply(503, { error: 'unavailable' })
  }
}

export async function addEntry(store: GuestbookStore | null, req: Request, now = Date.now()) {
  if (!sameOrigin(req)) return reply(403, { error: 'origin' })
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply(415, { error: 'type' })
  const body = await readBody(req).catch(() => null)
  if (typeof body?.message !== 'string') return reply(400, { error: 'invalid' })
  const checked = checkMessage(body.message)
  if ('error' in checked) return reply(400, { error: 'invalid' })
  if (!store) return reply(503, { error: 'unavailable' })

  for (const [key, time] of recent) if (now - time >= WAIT) recent.delete(key)
  const visitor = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
  if (recent.has(visitor)) return reply(429, { error: 'wait' })
  recent.set(visitor, now)
  try {
    const entry = await store.add(checked.message)
    return entry ? reply(201, { entry }) : reply(429, { error: 'wait' })
  } catch (err) {
    recent.delete(visitor)
    console.warn('[guestbook] add', err instanceof Error ? err.name : 'unknown')
    return reply(503, { error: 'unavailable' })
  }
}
