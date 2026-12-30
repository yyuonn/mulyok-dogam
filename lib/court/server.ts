import { createHash } from 'node:crypto'
import { readBody } from '../ai/server'
import { reply, sameOrigin } from '../guestbook/server'
import type { Decision, Vote } from '../mul/types'
import { checkShared, UUID, type SharedInput, type SharedTrial } from './rules'

export type Change = 'done' | 'denied' | 'missing'

export interface CourtStore {
  // 'joined' holds only the trials this browser voted on.
  list(owner: string | null, view: 'all' | 'joined'): Promise<SharedTrial[]>
  read(owner: string | null, id: string): Promise<SharedTrial | null>
  // Returns null when this browser or everyone together has published too much.
  add(owner: string, input: SharedInput): Promise<SharedTrial | null>
  decide(owner: string, id: string, decision: Decision | null): Promise<Change>
  remove(owner: string, id: string): Promise<Change>
  // 'closed' covers decided trials and moments when everyone together votes too fast.
  vote(voter: string, id: string, vote: Vote): Promise<SharedTrial | 'denied' | 'missing' | 'closed'>
}

export const KEY_HEADER = 'x-mulyok-key'

function ownerOf(req: Request) {
  const key = req.headers.get(KEY_HEADER)
  return key && UUID.test(key) ? createHash('sha256').update(key).digest('hex') : null
}

async function guarded(name: string, store: CourtStore | null, run: (store: CourtStore) => Promise<Response>) {
  if (!store) return reply(503, { error: 'unavailable' })
  try {
    return await run(store)
  } catch (err) {
    console.warn('[court]', name, err instanceof Error ? err.name : 'unknown')
    return reply(503, { error: 'unavailable' })
  }
}

const changed = (result: Change) =>
  result === 'done' ? reply(200, { ok: true }) : reply(result === 'denied' ? 403 : 404, { error: result })

const isJson = (req: Request) => req.headers.get('content-type')?.split(';')[0] === 'application/json'

export const listShared = (store: CourtStore | null, req: Request) =>
  guarded('list', store, async (s) => {
    const view = new URL(req.url).searchParams.get('view') === 'joined' ? 'joined' : 'all'
    return reply(200, { entries: await s.list(ownerOf(req), view) })
  })

export async function readShared(store: CourtStore | null, req: Request, id: string) {
  if (!UUID.test(id)) return reply(400, { error: 'invalid' })
  return guarded('read', store, async (s) => {
    const entry = await s.read(ownerOf(req), id)
    return entry ? reply(200, { entry }) : reply(404, { error: 'missing' })
  })
}

export async function voteShared(store: CourtStore | null, req: Request, id: string) {
  if (!sameOrigin(req)) return reply(403, { error: 'origin' })
  if (!isJson(req)) return reply(415, { error: 'type' })
  const voter = ownerOf(req)
  const vote = (await readBody(req).catch(() => null))?.vote
  if (!voter || !UUID.test(id) || !['buy', 'wait'].includes(vote)) return reply(400, { error: 'invalid' })
  return guarded('vote', store, async (s) => {
    const result = await s.vote(voter, id, vote)
    if (typeof result === 'object') return reply(200, { entry: result })
    return reply({ denied: 403, missing: 404, closed: 409 }[result], { error: result })
  })
}

export async function publishShared(store: CourtStore | null, req: Request) {
  if (!sameOrigin(req)) return reply(403, { error: 'origin' })
  if (!isJson(req)) return reply(415, { error: 'type' })
  const owner = ownerOf(req)
  const checked = checkShared(await readBody(req).catch(() => null))
  if (!owner || 'error' in checked) return reply(400, { error: 'invalid' })
  return guarded('add', store, async (s) => {
    const entry = await s.add(owner, checked.input)
    return entry ? reply(201, { entry }) : reply(429, { error: 'wait' })
  })
}

export async function decideShared(store: CourtStore | null, req: Request, id: string) {
  if (!sameOrigin(req)) return reply(403, { error: 'origin' })
  if (!isJson(req)) return reply(415, { error: 'type' })
  const owner = ownerOf(req)
  const decision = (await readBody(req).catch(() => null))?.decision
  if (!owner || !UUID.test(id) || ![null, 'bought', 'skipped'].includes(decision)) return reply(400, { error: 'invalid' })
  return guarded('decide', store, async (s) => changed(await s.decide(owner, id, decision)))
}

export async function removeShared(store: CourtStore | null, req: Request, id: string) {
  if (!sameOrigin(req)) return reply(403, { error: 'origin' })
  const owner = ownerOf(req)
  if (!owner || !UUID.test(id)) return reply(400, { error: 'invalid' })
  return guarded('remove', store, async (s) => changed(await s.remove(owner, id)))
}
