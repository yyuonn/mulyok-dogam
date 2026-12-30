import { database } from '@/lib/court/database'
import { voteShared } from '@/lib/court/server'

export const PUT = async (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  voteShared(database(), request, (await params).id)
