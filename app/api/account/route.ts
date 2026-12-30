import { handleAccount } from '@/lib/auth/account'
import { userOf } from '@/lib/auth/server'
import { query } from '@/lib/court/database'

export const dynamic = 'force-dynamic'

const run = (request: Request) => handleAccount({ sql: query(), user: (req) => userOf(req) }, request)

export const GET = run
export const POST = run
export const DELETE = run
