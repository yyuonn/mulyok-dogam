import { createHash } from 'node:crypto'
import { Pool } from '@neondatabase/serverless'

const sha = (text: string) => createHash('sha256').update(text).digest('hex')

export type Provider = 'google' | 'kakao'

// Each login is offered only where every part of it is configured. Client IDs are visible in the login
// address, so anything that does not look like one, such as a secret pasted in its place, keeps that login off.
export function loginProviders(env: NodeJS.ProcessEnv = process.env): Provider[] {
  const { KAKAO_CLIENT_ID: kakao = '', KAKAO_CLIENT_SECRET: secret } = env
  if (!env.DATABASE_URL || !env.BETTER_AUTH_SECRET) return []
  return [
    ...(/^[0-9a-f]{32}$/.test(kakao) && secret && secret !== kakao ? (['kakao'] as const) : []),
    ...(/^[\w-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_CLIENT_ID ?? '') && env.GOOGLE_CLIENT_SECRET
      ? (['google'] as const)
      : []),
  ]
}

// The required columns get values that say nothing about the person.
const nobody = (provider: Provider, id: string | number) => ({
  name: '회원',
  email: sha(`${provider}:${id}`).slice(0, 40) + `@${provider}.invalid`,
  emailVerified: false,
  image: undefined,
})

// Loaded on first use, so visitors who never log in do not wait for it.
export async function createAuth(pool: unknown, env: NodeJS.ProcessEnv) {
  const { betterAuth } = await import('better-auth')
  const offered = loginProviders(env)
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
        enabled: offered.includes('google'),
        clientId: env.GOOGLE_CLIENT_ID!,
        clientSecret: env.GOOGLE_CLIENT_SECRET!,
        prompt: 'select_account',
        // Asks only which account this is. Google then sends no name, email or picture.
        disableDefaultScope: true,
        scope: ['openid'],
        includeGrantedScopes: false,
        mapProfileToUser: ({ sub }) => nobody('google', sub),
      },
      kakao: {
        enabled: offered.includes('kakao'),
        clientId: env.KAKAO_CLIENT_ID!,
        clientSecret: env.KAKAO_CLIENT_SECRET!,
        // The provider has no prompt option of its own.
        authorizationEndpoint: 'https://kauth.kakao.com/oauth/authorize?prompt=select_account',
        // With no consent items requested, Kakao sends only its member number for this app.
        disableDefaultScope: true,
        mapProfileToUser: ({ id }) => nobody('kakao', id),
      },
    },
    databaseHooks: {
      account: {
        create: {
          // The app never calls Google or Kakao again, so it keeps no tokens.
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
  if (!loginProviders().length) return null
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
const OPEN = [
  'POST /api/auth/sign-in/social',
  'GET /api/auth/callback/google',
  'GET /api/auth/callback/kakao',
  'POST /api/auth/sign-out',
]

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
  // The person is looking at this address on the way back from Google or Kakao, so return them to the app.
  if (req.method === 'GET') return new Response(null, { status: 302, headers: { location: '/?login=failed' } })
  return Response.json({ error: 'unavailable' }, { status: 503 })
}
