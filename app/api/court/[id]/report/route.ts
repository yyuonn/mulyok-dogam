import { database } from '@/lib/court/database'
import { reportShared } from '@/lib/court/server'

export const POST = async (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  reportShared(database(), request, (await params).id)
