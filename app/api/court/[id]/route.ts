import { database } from '@/lib/court/database'
import { decideShared, readShared, removeShared } from '@/lib/court/server'

type Context = { params: Promise<{ id: string }> }

export const GET = async (request: Request, { params }: Context) =>
  readShared(database(), request, (await params).id)
export const PATCH = async (request: Request, { params }: Context) =>
  decideShared(database(), request, (await params).id)
export const DELETE = async (request: Request, { params }: Context) =>
  removeShared(database(), request, (await params).id)
