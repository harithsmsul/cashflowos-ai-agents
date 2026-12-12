import './globals.css'
import type { Metadata, Viewport } from 'next'
import Nav from './_components/Nav'
import BottomNav from './_components/BottomNav'
import ConnStatus from './_components/ConnStatus'
import { getPendingCount } from '@/lib/records'
import { getCurrentUser } from '@/lib/auth'
import { supabaseConfigured } from '@/lib/supabase'

export const metadata: Metadata = {
  title: 'CashFlowOS AI Agents 🤖',
  description: 'Your Money Robot — one AI HQ for the whole business.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'CashFlowOS', statusBarStyle: 'black-translucent' },
}

// theme-color drives the phone status-bar tint when installed to the home screen.
export const viewport: Viewport = {
  themeColor: '#0E1117',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const me = await getCurrentUser().catch(() => null)
  const isAdmin = me?.role === 'admin'

  // Logged out (login screen): no menu, no numbers — just the page.
  if (supabaseConfigured && !me) {
    return (
      <html lang="en" style={{ colorScheme: 'dark' }}>
        <body>{children}</body>
      </html>
    )
  }

  const pending = await getPendingCount()
  return (
    <html lang="en" style={{ colorScheme: 'dark' }}>
      <body>
        <div className="app">
          {/* Desktop sidebar — hidden on phones (BottomNav takes over ≤768px). */}
          <aside className="side">
            <div className="brand"><span className="logo" aria-hidden="true">🤖</span> CashFlowOS AI Agents</div>
            <Nav pendingCount={pending} isAdmin={isAdmin} userName={me?.name} />
            <p className="hint">One <code>records</code> table behind every tab. Your robots live in <code>agents/</code>.</p>
          </aside>
          <main className="main"><ConnStatus />{children}</main>
        </div>
        {/* Phone bottom bar — hidden on desktop. */}
        <BottomNav isAdmin={isAdmin} />
      </body>
    </html>
  )
}
