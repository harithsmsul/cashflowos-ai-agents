'use client'
import { useEffect, useRef, useState } from 'react'

// 🤖🏴‍☠️ Captain Bolt — a small pirate robot in the corner of every page.
// Click him to ask anything about the dashboard; /api/ask passes the question
// (plus the dashboard's numbers) to Claude and shows the answer here.

type Turn = { role: 'user' | 'assistant'; text: string }

const SUGGEST = [
  'How much cash came in this month?',
  'What is overdue right now?',
  'Which leads should I follow up?',
  'Summarise my business in 3 lines',
  'Teach me: what is a pipe class?',
]

export function BotFace({ size = 56 }: { size?: number }) {
  // Original design: round robot head, tricorn pirate hat, eye patch, antenna.
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <line x1="32" y1="6" x2="32" y2="13" stroke="#94A3B8" strokeWidth="2" />
      <circle cx="32" cy="5" r="3" fill="#F0855F" />
      <rect x="12" y="20" width="40" height="32" rx="12" fill="#2DD4BF" stroke="#0F766E" strokeWidth="2" />
      <rect x="18" y="27" width="28" height="17" rx="7" fill="#0E1117" />
      <circle cx="26" cy="35.5" r="3.6" fill="#38BDF8" className="ab-eye" />
      <path d="M33 30 h10 a2 2 0 0 1 2 2 v7 a2 2 0 0 1 -2 2 h-10 z" fill="#15181F" />
      <line x1="14" y1="26" x2="50" y2="37" stroke="#15181F" strokeWidth="1.6" />
      <path d="M26 47 q6 3 12 0" stroke="#0F766E" strokeWidth="2" fill="none" strokeLinecap="round" />
      <rect x="7" y="31" width="5" height="10" rx="2" fill="#0F766E" />
      <rect x="52" y="31" width="5" height="10" rx="2" fill="#0F766E" />
      <path d="M8 21 Q32 6 56 21 Q46 17 32 18 Q18 17 8 21 Z" fill="#1D2433" stroke="#F5B83D" strokeWidth="1.5" />
      <path d="M18 18 Q32 4 46 18 Z" fill="#1D2433" />
      <circle cx="32" cy="14" r="3" fill="#F5B83D" />
    </svg>
  )
}

export default function AskBot() {
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }) }, [turns, busy])
  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])

  async function ask(text: string) {
    const question = text.trim()
    if (!question || busy) return
    const history = turns.slice(-6)
    setTurns((t) => [...t, { role: 'user', text: question }])
    setQ('')
    setBusy(true)
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, history }),
      })
      const out = await res.json().catch(() => ({}))
      setTurns((t) => [...t, { role: 'assistant', text: out.answer || 'Something went wrong. Try again?' }])
    } catch {
      setTurns((t) => [...t, { role: 'assistant', text: "I couldn't reach the server. Check your connection and try again." }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {open && (
        <div className="askbot-panel" role="dialog" aria-label="Ask Captain Bolt about your dashboard">
          <div className="ab-head">
            <BotFace size={34} />
            <div>
              <b>Captain Bolt</b>
              <span>Ask anything about your dashboard · answers by Claude</span>
            </div>
            <button type="button" className="ab-x" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
          </div>
          <div className="ab-list" ref={listRef}>
            {turns.length === 0 && (
              <div className="ab-msg bot">Ahoy! 🏴‍☠️ I&apos;m Captain Bolt. Ask me about your cash, leads, content or tasks.</div>
            )}
            {turns.map((t, i) => (
              <div key={i} className={`ab-msg ${t.role === 'user' ? 'me' : 'bot'}`}>{t.text}</div>
            ))}
            {busy && <div className="ab-msg bot ab-typing"><span /><span /><span /></div>}
          </div>
          {turns.length === 0 && (
            <div className="ab-chips">
              {SUGGEST.map((s) => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}
            </div>
          )}
          <form className="ab-form" onSubmit={(e) => { e.preventDefault(); ask(q) }}>
            <textarea
              ref={inputRef}
              rows={1}
              value={q}
              maxLength={500}
              placeholder="Ask a question…"
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(q) } }}
            />
            <button type="submit" className="btn" disabled={busy || !q.trim()}>Ask</button>
          </form>
        </div>
      )}
      <button
        type="button"
        className={`askbot-fab${open ? ' on' : ''}`}
        aria-label={open ? 'Close Captain Bolt' : 'Ask Captain Bolt about your dashboard'}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <BotFace size={50} />
        {!open && <span className="ab-tip">Ask me!</span>}
      </button>
    </>
  )
}
