import { handleAI } from '@/lib/ai/server'

export function POST(request: Request) {
  return handleAI('analysis', request)
}
