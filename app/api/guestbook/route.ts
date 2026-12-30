import { database } from '@/lib/guestbook/database'
import { addEntry, listEntries } from '@/lib/guestbook/server'

export const dynamic = 'force-dynamic'

export const GET = () => listEntries(database())
export const POST = (request: Request) => addEntry(database(), request)
