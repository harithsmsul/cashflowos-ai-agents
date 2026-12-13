import { getRecords, getFunnel, rm, todayISO } from '@/lib/records'
import { supabase, supabaseConfigured } from '@/lib/supabase'
import { getCurrentUser, countUsers } from '@/lib/auth'
import { AGENTS } from '@/agents/registry'
import FunnelBar from '@/app/_components/FunnelBar'
import Stat from '@/app/_components/Stat'
import World3D, { type Dept } from '@/app/_components/World3D'
import Tilt3D from '@/app/_components/Tilt3D'

export const dynamic = 'force-dynamic'

// Count of proposals still waiting on a human YES — the 🙋 number. Guarded so an
// unconfigured/placeholder Supabase returns 0 instantly instead of hanging.
async function proposedCount(): Promise<number> {
  if (!supabaseConfigured) return 0
  const { count, error } = await supabase
    .from('agent_actions')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'proposed')
    .gt('expires_at', new Date().toISOString())
  if (error) return 0
  return count ?? 0
}

async function vaultCount(): Promise<number> {
  if (!supabaseConfigured) return 0
  const { count, error } = await supabase.from('vault_files').select('id', { count: 'exact', head: true })
  return error ? 0 : count ?? 0
}

export default async function Dashboard() {
  const [rows, waiting, files, me] = await Promise.all([
    getRecords(),
    proposedCount(),
    vaultCount(),
    getCurrentUser().catch(() => null),
  ])
  const funnel = getFunnel(rows)
  const today = todayISO()
  const st = (s?: string | null) => (s || '').toLowerCase()

  // ── The Money row ───────────────────────────────────────────────
  const sum = (cat: string, statuses?: string[]) =>
    rows
      .filter(r => r.category === cat && (!statuses || statuses.includes(st(r.status))))
      .reduce((s, r) => s + Number(r.amount || 0), 0)

  const cashIn = sum('cash_in')
  const cashOut = sum('cash_out')
  const net = cashIn - cashOut
  // "Who owes me" = money-in that hasn't landed yet (waiting / overdue / unpaid).
  const owed = sum('cash_in', ['waiting', 'overdue', 'unpaid', 'pending'])

  // ── One island per department ───────────────────────────────────
  const of = (c: string) => rows.filter(r => r.category === c)
  const openLeads = of('lead').filter(r => !['closed', 'nurture', 'lost'].includes(st(r.status))).length
  const inWorks = of('content').filter(r => st(r.status) !== 'posted').length
  const openTasks = of('task').filter(r => !['done', 'closed'].includes(st(r.status)))
  const lateTasks = openTasks.filter(r => r.due_date && r.due_date < today).length
  const isAdmin = me?.role === 'admin'
  const users = isAdmin ? await countUsers().catch(() => 0) : 0

  const depts: Dept[] = [
    { key: 'cash_in', name: 'Cash In', emoji: '💰', stat: rm(cashIn), href: '/cash-in', color: '#38BDF8' },
    { key: 'cash_out', name: 'Cash Out', emoji: '🧾', stat: rm(cashOut), href: '/cash-out', color: '#FF6B6B' },
    { key: 'lead', name: 'Leads', emoji: '🎯', stat: `${openLeads} open`, href: '/leads', color: '#F5B83D' },
    { key: 'customer', name: 'Customers', emoji: '🤝', stat: `${of('customer').length} clients`, href: '/customers', color: '#3DD68C' },
    { key: 'content', name: 'Content', emoji: '🎬', stat: `${inWorks} in the works`, href: '/content', color: '#E879F9' },
    { key: 'task', name: 'Tasks', emoji: '✅', stat: lateTasks ? `${openTasks.length} open · ${lateTasks} late` : `${openTasks.length} open`, href: '/tasks', color: '#A78BFA', alert: lateTasks > 0 },
    { key: 'approvals', name: 'Approvals', emoji: '🙋', stat: `${waiting} waiting`, href: '/approvals', color: '#F0855F', alert: waiting > 0 },
    { key: 'employees', name: 'AI Employees', emoji: '🤖', stat: `${AGENTS.length} robots`, href: '/employees', color: '#2DD4BF' },
    { key: 'vault', name: 'Vault', emoji: '🗄️', stat: `${files} file${files === 1 ? "" : "s"}`, href: '/vault', color: '#94A3B8' },
    ...(isAdmin ? [{ key: 'admin', name: 'Admin', emoji: '🛡️', stat: `${users} people`, href: '/admin', color: '#FACC15' }] : []),
  ]

  return (
    <>
      <World3D depts={depts} title="Dashboard" caption="Your whole business, one sea. Click an island to sail there." />

      {/* Row 1 — the funnel (whole-business river) */}
      <div className="float-3d"><FunnelBar funnel={funnel} /></div>

      {/* Row 2 — the money + the 🙋 count */}
      <p className="rowlabel">The Money</p>
      <Tilt3D className="grid grid-3d">
        <Stat label="Cash In" value={rm(cashIn)} />
        <Stat label="Cash Out" value={rm(cashOut)} />
        <Stat label="Net" value={rm(net)} />
        <Stat label="Who Owes Me" value={rm(owed)} />
        <Stat label="🙋 Needs your YES" value={waiting} yes={waiting > 0} href="/approvals" />
      </Tilt3D>
    </>
  )
}
