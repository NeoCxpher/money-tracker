import type { Metadata, Viewport } from 'next'
import { Anek_Latin } from 'next/font/google'
import './globals.css'

const anek = Anek_Latin({ subsets: ['latin'], axes: ['wdth'], variable: '--font-anek' })

export const metadata: Metadata = {
  title: 'Money tracker',
  description: 'See where your money goes.',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={anek.variable}>
      <body>{children}</body>
    </html>
  )
}
