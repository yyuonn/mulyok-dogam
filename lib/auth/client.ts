import { browserKey } from '../court/client'
import type { Provider } from './server'

// Set before leaving for Google or Kakao and cleared once this browser's text has moved to the account.
const LINK = 'mulyok-dogam:link'

async function call(path: string, method: string, body?: unknown, key?: string | null) {
  try {
    const res = await fetch(path, {
      method,
      cache: 'no-store',
      headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...(key && { 'x-mulyok-key': key }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

export async function loadAccount(): Promise<Provider | 'out' | 'failed'> {
  const res = await call('/api/account', 'GET')
  return res ? (res.login || 'out') : 'failed'
}

// Leaves the page on success.
export async function startLogin(provider: Provider, link: boolean): Promise<boolean> {
  const res = await call('/api/auth/sign-in/social', 'POST', {
    provider,
    callbackURL: '/?login=done',
    errorCallbackURL: '/?login=failed',
  })
  if (typeof res?.url !== 'string') return false
  try {
    if (link) localStorage.setItem(LINK, '1')
    else localStorage.removeItem(LINK)
  } catch {}
  window.location.assign(res.url)
  return true
}

const waiting = () => {
  try {
    return localStorage.getItem(LINK) === '1'
  } catch {
    return false
  }
}

const settled = () => {
  try {
    localStorage.removeItem(LINK)
  } catch {}
}

// Returns false only when there was something to move and it did not work.
export async function finishLink(): Promise<boolean> {
  if (!waiting()) return true
  const key = browserKey()
  if (key && !(await call('/api/account', 'POST', undefined, key))) return false
  settled()
  return true
}

export const logout = async () => !!(await call('/api/auth/sign-out', 'POST', {}))

export async function closeAccount(): Promise<boolean> {
  if (!(await call('/api/account', 'DELETE'))) return false
  settled()
  // The login is already gone; this only clears its cookie.
  await logout()
  return true
}
