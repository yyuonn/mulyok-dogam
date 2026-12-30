import { createHash } from 'node:crypto'
import { Pool } from '@neondatabase/serverless'

const sha = (text: string) => createHash('sha256').update(text).digest('hex')

// Login is offered only where every part of it is configured. The client ID is visible in Google's login
// address, so anything that does not look like one, such as a secret pasted in its place, keeps login off.
export function loginReady(env: NodeJS.ProcessEnv = process.env) {
  return !!(env.DATABASE_URL && /^[\w-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_CLIENT_ID ?? '') && env.GOOGLE_CLIENT_SECRET && env.BETTER_AUTH_SECRET)
}

// Loaded on first use, so visitors who never log in do not wait for it.
export async function createAuth(pool: unknown, env: NodeJS.ProcessEnv) {
  const { betterAuth } = await import('better-auth')
  return betterAuth({
    appName: '물욕도감',
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: pool as never,
    telemetry: { enabled: false },
    logger: { level: 'error' },
    user: { modelName: 'auth_user' },
    session: { modelName: 'auth_session', expiresIn: 60 * 60 * 24 * 30 },
    account: { modelName: 'auth_account', updateAccountOnSignIn: false },
    verification: { modelName: 'auth_verification' },
    onAPIError: { errorURL: '/?login=failed' },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID!,
        clientSecret: env.GOOGLE_CLIENT_SECRET!,
        prompt: 'select_account',
        // Asks only which account this is. Google then sends no name, email or picture,
        // so the required columns get values that say nothing about the person.
        disableDefaultScope: true,
        scope: ['openid'],
        includeGrantedScopes: false,
        mapProfileToUser: ({ sub }) => ({
          name: '회원',
          email: sha('google:' + sub).slice(0, 40) + '@google.invalid',
          emailVerified: false,
          image: undefined,
        }),
      },
    },
    databaseHooks: {
      account: {
        create: {
          // The app never calls Google again, so it keeps no tokens.
          before: async (account) => ({
            data: { ...account, accessToken: null, refreshToken: null, idToken: null },
          }),
        },
      },
      session: {
        create: { before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }) },
      },
    },
  })
}

export type Auth = Awaited<ReturnType<typeof createAuth>>

let current: Promise<Auth> | undefined

export function auth(): Promise<Auth> | null {
  if (!loginReady()) return null
  if (!current) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5000 })
    // An idle connection that the database closes must not stop the server.
    pool.on('error', () => {})
    current = createAuth(pool, process.env)
    current.catch(() => (current = undefined))
  }
  return current
}

// Owners of published text are stored as hashes, so an account gets one of its own.
export const accountHash = (userId: string) => sha('account:' + userId)

export async function userOf(req: Request, from: Promise<Auth> | null = auth()): Promise<string | null> {
  if (!from || !/(^|[; ])(__Secure-)?better-auth\.session_token=/.test(req.headers.get('cookie') ?? '')) return null
  return (await (await from).api.getSession({ headers: req.headers }))?.user.id ?? null
}

export async function accountOf(req: Request) {
  const id = await userOf(req)
  return id && accountHash(id)
}

// Only these endpoints are used. The rest, such as profile editing, stay closed.
const OPEN = ['POST /api/auth/sign-in/social', 'GET /api/auth/callback/google', 'POST /api/auth/sign-out']

export async function handleAuth(req: Request, from: Promise<Auth> | null = auth()) {
  if (!from || !OPEN.includes(req.method + ' ' + new URL(req.url).pathname))
    return Response.json({ error: 'missing' }, { status: 404 })
  try {
    const res = await (await from).handler(req)
    if (res.status < 500) return res
    console.warn('[auth] status', res.status)
  } catch (err) {
    console.warn('[auth]', err instanceof Error ? err.name : 'unknown')
  }
  // The person is looking at this address on the way back from Google, so return them to the app.
  if (req.method === 'GET') return new Response(null, { status: 302, headers: { location: '/?login=failed' } })
  return Response.json({ error: 'unavailable' }, { status: 503 })
}
