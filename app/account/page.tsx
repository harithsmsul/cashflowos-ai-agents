import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import ChangePasswordForm from './ChangePasswordForm'

export const dynamic = 'force-dynamic'

// "My account": who you're logged in as, change your password, log out.
// If the admin gave you a temporary password, you land here first and must change it.
export default async function Account() {
  const me = await getCurrentUser()
  if (!me) redirect('/login')

  return (
    <>
      <h1 className="ph">My account</h1>
      <p className="cap">Logged in as <b>{me.name || me.email}</b> · {me.email} · <span className={`pill ${me.role === 'admin' ? 'approved' : 'open'}`}>{me.role === 'admin' ? 'Admin' : 'Staff (read-only)'}</span></p>

      {me.must_change ? (
        <div className="banner warn">
          You're using a temporary password. Choose your own password below to continue.
        </div>
      ) : null}

      <div className="panel" style={{ maxWidth: 440 }}>
        <h2 className="panel-title">Change password</h2>
        <ChangePasswordForm mustChange={me.must_change} />
      </div>

      <form action="/api/logout" method="post" style={{ marginTop: 18 }}>
        <button className="btn ghost" type="submit">Log out</button>
      </form>
    </>
  )
}
