import type { AppData } from './types'

// Unsaved writing. Kept apart from the records, one entry per form, and only in this browser.
export const DRAFT_PREFIX = 'mulyok-dogam:draft:'

type Fields = Record<string, unknown>
type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>
// Each changed field with the value it was changed from.
type Saved = { id?: string; fields: Record<string, [unknown, unknown]> }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export function changedFields(initial: Fields, values: Fields): Saved['fields'] {
  return Object.fromEntries(
    Object.keys(initial)
      .filter((k) => !same(initial[k], values[k]))
      .map((k) => [k, [initial[k], values[k]]]),
  )
}

// A form over an existing record skips fields whose saved value has changed since, so old writing never hides newer records.
export function readDraft<T extends object>(storage: DraftStorage, key: string, initial: T, fresh: boolean) {
  const values = { ...initial } as Fields
  let id: string | undefined
  try {
    const saved = JSON.parse(storage.getItem(DRAFT_PREFIX + key) ?? 'null') as Saved | null
    if (saved && typeof saved.fields === 'object') {
      if (typeof saved.id === 'string') id = saved.id
      for (const [k, pair] of Object.entries(saved.fields ?? {})) {
        if (!Object.hasOwn(initial, k) || !Array.isArray(pair) || pair.length !== 2) continue
        const now = (initial as Fields)[k]
        const value = pair[1] ?? undefined
        // Undefined is a choice that was cleared, such as a sticker.
        if (now !== undefined && value !== undefined && typeof value !== typeof now) continue
        if (fresh || same(pair[0] ?? undefined, now)) values[k] = value
      }
    }
  } catch {
    // An unreadable draft is ignored and replaced by the next change.
  }
  return { values: values as T, id }
}

export function writeDraft(storage: DraftStorage, key: string, initial: object, values: object, id?: string) {
  const fields = changedFields(initial as Fields, values as Fields)
  try {
    if (Object.keys(fields).length) storage.setItem(DRAFT_PREFIX + key, JSON.stringify({ id, fields }))
    else storage.removeItem(DRAFT_PREFIX + key)
    return true
  } catch {
    return false
  }
}

// With data, removes only drafts of records that no longer exist. Without it, removes every draft.
export function dropDrafts(storage: DraftStorage, data?: AppData) {
  try {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k) =>
      k?.startsWith(DRAFT_PREFIX),
    ) as string[]
    if (!keys.length) return
    const ids = data && new Set([...data.trials, ...data.diaries, ...data.criteria].map((x) => x.id))
    for (const key of keys) {
      const [kind, id] = key.slice(DRAFT_PREFIX.length).split(':')
      if (!ids || (id && id !== 'new' && kind !== 'shared' && !ids.has(id))) storage.removeItem(key)
    }
  } catch {
    // Storage is unavailable, so there is nothing to remove.
  }
}
