import type { Metadata } from 'next'
import { Noto_Sans_KR } from 'next/font/google'
import './globals.css'

const notoSansKR = Noto_Sans_KR({
  weight: ['300', '400', '500', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-noto',
})

export const metadata: Metadata = {
  title: 'ELRI Sentinel — 전자상거래 이상징후 조기경보 대시보드',
  description: 'HS6404 중국발 저가·다건 수입 이상징후 모니터링 | E-commerce Low-price Risk Index',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko">
      <body className={notoSansKR.variable}>{children}</body>
    </html>
  )
}
