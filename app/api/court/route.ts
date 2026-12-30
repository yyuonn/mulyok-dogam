import { database } from '@/lib/court/database'
import { listShared, publishShared } from '@/lib/court/server'

export const dynamic = 'force-dynamic'

export const GET = (request: Request) => listShared(database(), request)
export const POST = (request: Request) => publishShared(database(), request)
