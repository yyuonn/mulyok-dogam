import { headers } from 'next/headers'
import { MulApp } from '@/components/mul/app-shell'
import { deploymentMode } from '@/lib/ai/server'

export default async function Page() {
  return <MulApp mode={deploymentMode((await headers()).get('host'))} shared={!!process.env.DATABASE_URL} />
}
