import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Nanum_Pen_Script, Noto_Sans_KR } from 'next/font/google'
import './globals.css'

const noto = Noto_Sans_KR({
  weight: ['400', '500', '700', '900'],
  variable: '--font-noto',
  display: 'swap',
  preload: false,
})

const pen = Nanum_Pen_Script({
  weight: '400',
  variable: '--font-pen',
  display: 'swap',
  preload: false,
})

export const metadata: Metadata = {
  title: '물욕도감',
  icons: { icon: '/icon.svg' },
  description: '살까 말까 물으러 왔다가, 지난번에 안 잠겼던 지퍼를 다시 만난다. 대학생을 위한 소비 재판소 · 다이어리 · 도감.',
  generator: 'v0.app',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light',
  themeColor: '#FFFCF7',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ko" className={`${noto.variable} ${pen.variable} bg-background`}>
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
