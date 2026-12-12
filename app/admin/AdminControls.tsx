'use client'
import { useState, useTransition } from 'react'
import { createUser, resetPassword, removeUser } from './actions'

type Result = { ok: boolean; message: string; tempPassword?: string }

// Shows a result line; a temporary password gets a big copyable box (shown once).
function ResultBox({ r }: { r: Result }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className={`result ${r.ok ? 'ok' : 'bad'}`}>
      <p style={{ margin: 0 }}>{r.message}</p>
      {r.tempPassword ? (
        <div className="temp-pw">
          <code>{r.tempPassword}</code>
          <button type="button" className="btn ghost sm" onClick={() => {
            navigator.clipboard?.writeText(r.tempPassword!).then(() => setCopied(true)).catch(() => {})
          }}>{copied ? 'Copied ✓' : 'Copy'}</button>
        </div>
      ) : null}
    </div>
  )
}

export function AddUserForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [pending, start] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    start(async () => {
      const r = await createUser(name, email)
      setResult(r)
      if (r.ok) { setName(''); setEmail('') }
    })
  }

  return (
    <form onSubmit={submit}>
      <div className="form-row">
        <div>
          <label className="field-label">Name</label>
          <input className="login-input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Nuha" />
        </div>
        <div>
          <label className="field-label">Email</label>
          <input className="login-input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nuha@company.com" />
        </div>
        <div className="form-row-btn">
          <button className="btn" type="submit" disabled={pending || !name || !email}>{pending ? 'Adding…' : '+ Add user'}</button>
        </div>
      </div>
      {result ? <ResultBox r={result} /> : null}
    </form>
  )
}

export function UserRowActions({ id, name }: { id: number; name: string }) {
  const [result, setResult] = useState<Result | null>(null)
  const [pending, start] = useTransition()

  return (
    <div>
      <div className="btnrow">
        <button className="btn ghost sm" disabled={pending} onClick={() => {
          if (!confirm(`Reset ${name}'s password? They'll be logged out and need the new temporary password.`)) return
          start(async () => setResult(await resetPassword(id)))
        }}>Reset password</button>
        <button className="btn danger sm" disabled={pending} onClick={() => {
          if (!confirm(`Remove ${name}? They will no longer be able to log in.`)) return
          start(async () => setResult(await removeUser(id)))
        }}>Remove</button>
      </div>
      {result ? <ResultBox r={result} /> : null}
    </div>
  )
}
