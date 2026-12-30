import { database } from '@/lib/court/database'
import { addComment, listComments } from '@/lib/court/server'

type Context = { params: Promise<{ id: string }> }

export const GET = async (request: Request, { params }: Context) => listComments(database(), request, (await params).id)
export const POST = async (request: Request, { params }: Context) => addComment(database(), request, (await params).id)
