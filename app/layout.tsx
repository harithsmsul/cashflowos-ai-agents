import './globals.css'
import type { Metadata, Viewport } from 'next'
import Nav from './_components/Nav'
import BottomNav from './_components/BottomNav'
import ConnStatus from './_components/ConnStatus'
import { getPendingCount } from '@/lib/records'
import { getCurrentUser } from '@/lib/auth'
import AskBot from './_components/AskBot'
import PirateClicks from './_components/PirateClicks'

export const metadata: Metadata = {
  title: 'One Piece Smart Money',
  description: 'Your Money Robot — one AI HQ for the whole business.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icons/emblem.svg', apple: '/icons/icon-192.png' },
  appleWebApp: { capable: true, title: 'Smart Money', statusBarStyle: 'black-translucent' },
}

// theme-color drives the phone status-bar tint when installed to the home screen.
export const viewport: Viewport = {
  themeColor: '#0E1117',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Open, view-only app. Only the Admin section needs an email login.
  const [pending, me] = await Promise.all([getPendingCount(), getCurrentUser().catch(() => null)])
  const isAdmin = me?.role === 'admin'
  return (
    <html lang="en" style={{ colorScheme: 'dark' }}>
      <body>
        <div className="app">
          {/* Desktop sidebar — hidden on phones (BottomNav takes over ≤768px). */}
          <aside className="side">
            <div className="brand"><img className="logo" src="/icons/emblem.svg" alt="" aria-hidden="true" /> One Piece Smart Money</div>
            <Nav pendingCount={pending} isAdmin={isAdmin} userName={me?.name} loggedIn={Boolean(me)} />
            <p className="hint">One <code>records</code> table behind every tab. Your robots live in <code>agents/</code>.</p>
          </aside>
          <main className="main"><ConnStatus />{children}</main>
        </div>
        {/* Phone bottom bar — hidden on desktop. */}
        <BottomNav isAdmin={isAdmin} loggedIn={Boolean(me)} />
        {/* Pirate robot helper: ask anything about the dashboard. */}
        <AskBot />
        {/* Cannon, coin and splash effects on every click. */}
        <PirateClicks />
      </body>
    </html>
  )
}
