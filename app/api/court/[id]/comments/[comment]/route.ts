import { database } from '@/lib/court/database'
import { removeComment } from '@/lib/court/server'

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string; comment: string }> }) {
  const { id, comment } = await params
  return removeComment(database(), request, id, comment)
}
