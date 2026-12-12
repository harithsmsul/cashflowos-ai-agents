import { redirect } from 'next/navigation'
import { getCurrentUser, listUsers } from '@/lib/auth'
import { AddUserForm, UserRowActions } from './AdminControls'

export const dynamic = 'force-dynamic'

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'

// 🛡️ The Admin tab — admin only (proxy.ts also blocks staff from /admin).
export default async function Admin() {
  const me = await getCurrentUser()
  if (!me) redirect('/login')
  if (me.role !== 'admin') redirect('/')
  const users = await listUsers()
  const staff = users.filter(u => u.role === 'staff')

  return (
    <>
      <h1 className="ph">Admin</h1>
      <p className="cap">Who can log in to your app. Staff can see every tab but can't approve or change anything.</p>

      <div className="grid">
        <div className="stat tone-blue"><p className="l">People with access</p><p className="v">{users.length}</p></div>
        <div className="stat tone-green"><p className="l">Staff (read-only)</p><p className="v">{staff.length}</p></div>
        <div className="stat tone-amber"><p className="l">Waiting to set a password</p><p className="v">{users.filter(u => u.must_change).length}</p></div>
      </div>

      <div className="panel">
        <h2 className="panel-title">Add a staff member</h2>
        <p className="cap" style={{ margin: '0 0 12px' }}>
          They get a temporary password to log in once, then they pick their own.
        </p>
        <AddUserForm />
      </div>

      <h2 className="rowlabel" style={{ marginTop: 26 }}>Users</h2>
      <table className="tbl">
        <thead>
          <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last login</th><th></th></tr>
        </thead>
        <tbody>
          {users.map(u => (
            <tr key={u.id}>
              <td data-label="Name">{u.name || '—'}{u.id === me.id ? ' (you)' : ''}</td>
              <td data-label="Email">{u.email}</td>
              <td data-label="Role"><span className={`pill ${u.role === 'admin' ? 'approved' : 'open'}`}>{u.role === 'admin' ? 'Admin' : 'Staff'}</span></td>
              <td data-label="Status">{u.must_change ? <span className="pill pending">Temp password</span> : <span className="pill done">Active</span>}</td>
              <td data-label="Last login">{fmt(u.last_login_at)}</td>
              <td data-label="">{u.role === 'staff' ? <UserRowActions id={u.id} name={u.name || u.email} /> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
