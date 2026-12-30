import type { Decision, Vote } from '../mul/types'
import { UUID, type SharedComment, type SharedEvidence, type SharedInput, type SharedTrial } from './rules'

// Proves which published trials belong to this browser. It is separate from the records,
// so published trials can still be deleted after the records are reset.
const KEY = 'mulyok-dogam:court-key'

export function browserKey(create = false) {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved && UUID.test(saved)) return saved
    if (!create) return null
    const made = crypto.randomUUID()
    localStorage.setItem(KEY, made)
    return made
  } catch {
    return null
  }
}

async function call(path: string, method: string, body?: unknown, create = false): Promise<Response | null> {
  const key = browserKey(create)
  // Without a stored key the trial could never be deleted again, so nothing is published.
  if (create && !key) return null
  try {
    return await fetch('/api/court' + path, {
      method,
      cache: 'no-store',
      headers: {
        ...(key && { 'x-mulyok-key': key }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    return null
  }
}

export async function fetchShared(view: 'all' | 'joined' = 'all'): Promise<SharedTrial[] | null> {
  const res = await call(view === 'joined' ? '?view=joined' : '', 'GET')
  return res?.ok ? ((await res.json()).entries as SharedTrial[]) : null
}

export async function publish(input: SharedInput): Promise<{ id: string } | { error: string }> {
  const res = await call('', 'POST', input, true)
  if (res?.status === 201) return { id: (await res.json()).entry.id }
  return {
    error:
      res?.status === 429
        ? '지금은 더 공개할 수 없어요. 고민은 하루에 5개까지 공개할 수 있어요.'
        : '공개하지 못했어요. 인터넷 연결과 브라우저 저장 설정을 확인하고 다시 눌러 주세요.',
  }
}

export type Outcome = 'done' | 'denied' | 'failed'

export async function unpublish(id: string): Promise<Outcome> {
  const res = await call('/' + id, 'DELETE')
  // Already gone is what the owner asked for.
  if (res?.ok || res?.status === 404) return 'done'
  return res?.status === 403 || res?.status === 400 ? 'denied' : 'failed'
}

export async function sendChange(
  id: string,
  change: { decision: Decision | null } | { evidence: SharedEvidence[] },
): Promise<Outcome | 'missing'> {
  const res = await call('/' + id, 'PATCH', change)
  if (res?.ok) return 'done'
  if (res?.status === 404) return 'missing'
  return res?.status === 403 || res?.status === 400 ? 'denied' : 'failed'
}

export async function readShared(id: string): Promise<SharedTrial | 'missing' | 'failed'> {
  const res = await call('/' + id, 'GET')
  if (res?.ok) return (await res.json()).entry
  return res?.status === 404 ? 'missing' : 'failed'
}

export async function sendVote(id: string, vote: Vote): Promise<SharedTrial | 'missing' | 'closed' | 'failed'> {
  const res = await call('/' + id + '/vote', 'PUT', { vote }, true)
  if (res?.ok) return (await res.json()).entry
  return res?.status === 404 ? 'missing' : res?.status === 409 ? 'closed' : 'failed'
}

export async function fetchComments(trial: string): Promise<SharedComment[] | null> {
  const res = await call(`/${trial}/comments`, 'GET')
  return res?.ok ? (await res.json()).entries : null
}

export async function sendComment(
  trial: string,
  message: string,
): Promise<SharedComment | 'missing' | 'closed' | 'wait' | 'failed'> {
  const res = await call(`/${trial}/comments`, 'POST', { message }, true)
  if (res?.ok) return (await res.json()).entry
  return res?.status === 404 ? 'missing' : res?.status === 409 ? 'closed' : res?.status === 429 ? 'wait' : 'failed'
}

export async function deleteComment(trial: string, id: string): Promise<boolean> {
  const res = await call(`/${trial}/comments/${id}`, 'DELETE')
  return !!res && (res.ok || res.status === 404)
}

export async function sendReport(trial: string, comment: string | null): Promise<'done' | 'wait' | 'failed'> {
  const res = await call(`/${trial}/report`, 'POST', { comment }, true)
  // Something already deleted needs no report.
  return res?.ok || res?.status === 404 ? 'done' : res?.status === 429 ? 'wait' : 'failed'
}
