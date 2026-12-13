'use client'
import { useEffect, useState } from 'react'

// The lock screen. Normally: email + password. The very first time (no users yet)
// it switches to "First-time setup": prove you own the app with the old passcode,
// then create your admin login. This page is EXCLUDED from the gate in proxy.ts.

const MESSAGES: Record<string, string> = {
  wrong_login: "That email and password don't match. Try again, or ask your admin to reset your password.",
  wrong_passcode: "That passcode doesn't match the app's APP_PASSCODE.",
  already_set_up: 'Setup is already done — log in with your email and password.',
  name_required: 'Please enter your name.',
  bad_email: "That doesn't look like an email address.",
  short_password: 'Your password needs at least 8 characters.',
  users_table_missing: "The app_users table is missing — run supabase/schema.sql in Supabase's SQL Editor.",
  not_configured: "Supabase isn't connected yet — add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.",
}

export default function Login() {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch('/api/login')
      .then(r => r.json())
      .then(b => {
        setNeedsSetup(Boolean(b.needsSetup))
        if (b.error) setError(MESSAGES[b.error] ?? '')
      })
      .catch(() => setNeedsSetup(false))
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = needsSetup
        ? { mode: 'setup', passcode, name, email, password }
        : { mode: 'login', email, password }
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const out = await res.json().catch(() => ({}))
      if (res.ok && out.ok) {
        window.location.href = out.mustChange ? '/account' : '/admin'
        return
      }
      setError(MESSAGES[out.reason] ?? 'Something went wrong. Try again.')
    } catch {
      setError('Something went wrong reaching the server. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  if (needsSetup === null) return <div className="login-wrap" />

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="brand" style={{ marginBottom: 8 }}>
          <img className="logo" src="/icons/emblem.svg" alt="" aria-hidden="true" /> One Piece Smart Money
        </div>

        {needsSetup ? (
          <>
            <h1 className="ph" style={{ fontSize: 18 }}>First-time setup</h1>
            <p className="cap" style={{ margin: '4px 0 16px' }}>
              Enter the app passcode once to prove it's yours, then create your admin login.
              After this, everyone logs in with their own email and password.
            </p>
            <label className="field-label">App passcode</label>
            <input className="login-input" type="password" autoComplete="off" value={passcode}
              onChange={e => setPasscode(e.target.value)} autoFocus />
            <label className="field-label">Your name</label>
            <input className="login-input" type="text" autoComplete="name" value={name}
              onChange={e => setName(e.target.value)} />
          </>
        ) : (
          <>
            <h1 className="ph" style={{ fontSize: 18 }}>Admin login</h1>
            <p className="cap" style={{ margin: '4px 0 16px' }}>The rest of the app is open to view. Log in with your email and password to manage people and approve robot actions.</p>
          </>
        )}

        <label className="field-label">Email</label>
        <input className="login-input" type="email" autoComplete="email" value={email}
          onChange={e => setEmail(e.target.value)} autoFocus={!needsSetup} />
        <label className="field-label">{needsSetup ? 'New password (8+ characters)' : 'Password'}</label>
        <input className="login-input" type="password"
          autoComplete={needsSetup ? 'new-password' : 'current-password'} value={password}
          onChange={e => setPassword(e.target.value)} />

        {error ? <p className="login-error">{error}</p> : null}
        <button className="btn" type="submit" style={{ width: '100%', marginTop: 16 }}
          disabled={busy || !email || !password || (needsSetup ? !passcode || !name : false)}>
          {busy ? 'Checking…' : needsSetup ? 'Create admin & log in' : 'Log in'}
        </button>
        <p className="cap" style={{ marginTop: 14, textAlign: 'center' }}><a href="/">← Back to the Dashboard</a></p>
      </form>
    </div>
  )
}
