'use client'
import { useState, useTransition } from 'react'
import { changePassword } from './actions'

export default function ChangePasswordForm({ mustChange }: { mustChange: boolean }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (next !== again) return setMsg({ ok: false, text: "The two new passwords don't match." })
    start(async () => {
      const r = await changePassword(current, next)
      setMsg({ ok: r.ok, text: r.message })
      if (r.ok) {
        setCurrent(''); setNext(''); setAgain('')
        if (mustChange) window.location.href = '/'
      }
    })
  }

  return (
    <form onSubmit={submit}>
      <label className="field-label">{mustChange ? 'Temporary password' : 'Current password'}</label>
      <input className="login-input" type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} />
      <label className="field-label">New password (8+ characters)</label>
      <input className="login-input" type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} />
      <label className="field-label">New password again</label>
      <input className="login-input" type="password" autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} />
      {msg ? <p className={msg.ok ? 'form-ok' : 'login-error'}>{msg.text}</p> : null}
      <button className="btn" type="submit" style={{ marginTop: 14 }} disabled={pending || !current || !next || !again}>
        {pending ? 'Saving…' : 'Save new password'}
      </button>
    </form>
  )
}
