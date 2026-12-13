'use client'
import { useEffect, useMemo, useState } from 'react'
import { SECTIONS, CAREER, GLOSSARY, type Section } from './content'

type Tab = Section['key'] | 'tools' | 'glossary'
const STORE = 'cfo-eng-studied'

export default function EngineeringStudy() {
  const [tab, setTab] = useState<Tab>('materials')
  const [done, setDone] = useState<Set<string>>(new Set())
  const [query, setQuery] = useState('')

  useEffect(() => {
    try { setDone(new Set(JSON.parse(localStorage.getItem(STORE) ?? '[]'))) } catch { /* fresh start */ }
    const h = window.location.hash.slice(1) as Tab
    if (['materials', 'stress', 'layout', 'tools', 'glossary'].includes(h)) setTab(h)
  }, [])
  const toggle = (id: string) => {
    setDone((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      localStorage.setItem(STORE, JSON.stringify([...next]))
      return next
    })
  }
  const go = (t: Tab) => { setTab(t); history.replaceState(null, '', `#${t}`) }

  const total = SECTIONS.reduce((n, s) => n + s.topics.length, 0)
  const doneAll = SECTIONS.reduce((n, s) => n + s.topics.filter((t) => done.has(t.id)).length, 0)
  const section = SECTIONS.find((s) => s.key === tab)

  return (
    <div className="eng">
      <div className="eng-progress">
        <span>📚 Your progress: <b>{doneAll}</b> of {total} lessons</span>
        <div className="eng-bar"><i style={{ width: `${(doneAll / total) * 100}%` }} /></div>
      </div>

      <div className="eng-tabs" role="tablist">
        {SECTIONS.map((s) => {
          const n = s.topics.filter((t) => done.has(t.id)).length
          return (
            <button key={s.key} role="tab" aria-selected={tab === s.key} className={tab === s.key ? 'on' : ''} style={{ ['--c' as string]: s.color }} onClick={() => go(s.key)}>
              {s.emoji} {s.name} <small>{n}/{s.topics.length}</small>
            </button>
          )
        })}
        <button role="tab" aria-selected={tab === 'tools'} className={tab === 'tools' ? 'on' : ''} onClick={() => go('tools')}>🧮 Calculators</button>
        <button role="tab" aria-selected={tab === 'glossary'} className={tab === 'glossary' ? 'on' : ''} onClick={() => go('glossary')}>📖 Glossary & career</button>
      </div>

      {section && <SectionView s={section} done={done} toggle={toggle} query={query} setQuery={setQuery} />}
      {tab === 'tools' && <Calculators />}
      {tab === 'glossary' && <Glossary />}

      <p className="eng-note">⚠️ Study notes for learning. Values marked “typical” vary by code edition, client and company standard — always check the governing code and your project specification.</p>
    </div>
  )
}

function SectionView({ s, done, toggle, query, setQuery }: { s: Section; done: Set<string>; toggle: (id: string) => void; query: string; setQuery: (q: string) => void }) {
  const q = query.trim().toLowerCase()
  const topics = useMemo(
    () => (q ? s.topics.filter((t) => (t.title + ' ' + t.points.join(' ') + ' ' + (t.tip ?? '')).toLowerCase().includes(q)) : s.topics),
    [q, s],
  )
  return (
    <section className="eng-sec" style={{ ['--c' as string]: s.color }}>
      <div className="eng-role">
        <h2>{s.emoji} The {s.name} engineer</h2>
        <p>{s.role}</p>
        <div className="eng-cols">
          <div>
            <h3>What you do every day</h3>
            <ul>{s.daily.map((d) => <li key={d}>{d}</li>)}</ul>
          </div>
          <div>
            <h3>What you deliver</h3>
            <ul>{s.deliverables.map((d) => <li key={d}>{d}</li>)}</ul>
            <h3>Software & tools</h3>
            <div className="eng-chips">{s.tools.map((t) => <span key={t}>{t}</span>)}</div>
          </div>
        </div>
      </div>

      <div className="eng-head">
        <h2>Lessons</h2>
        <input className="eng-search" type="search" placeholder={`Search ${s.name.toLowerCase()}…`} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {topics.length === 0 && <p className="cap">No lesson matches “{query}”.</p>}
      {topics.map((t, i) => (
        <details key={t.id} className={`eng-topic${done.has(t.id) ? ' done' : ''}`} open={i === 0 && !q ? true : undefined}>
          <summary>
            <span className="eng-num">{s.topics.indexOf(t) + 1}</span>
            <span className="eng-title">{t.title}</span>
            {done.has(t.id) && <span className="eng-tick">✓ studied</span>}
          </summary>
          <ul>{t.points.map((p) => <li key={p}>{p}</li>)}</ul>
          {t.table && (
            <div className="eng-table-wrap">
              <table className="eng-table">
                <thead><tr>{t.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{t.table.rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
          {t.tip && <p className="eng-tip">💡 {t.tip}</p>}
          <button type="button" className="btn eng-done no-fx" onClick={() => toggle(t.id)}>
            {done.has(t.id) ? '↺ Mark as not studied' : '✓ Mark as studied'}
          </button>
        </details>
      ))}

      <h2 className="eng-h2">🃏 Flashcards — test yourself</h2>
      <p className="cap">Think of your answer, then tap the card to flip it.</p>
      <div className="eng-cards">
        {s.quiz.map((c) => <Flashcard key={c.q} q={c.q} a={c.a} />)}
      </div>
    </section>
  )
}

function Flashcard({ q, a }: { q: string; a: string }) {
  const [flip, setFlip] = useState(false)
  return (
    <button type="button" className={`eng-card${flip ? ' flip' : ''}`} onClick={() => setFlip((f) => !f)} aria-pressed={flip}>
      <span className="eng-card-in">
        <span className="eng-front"><small>Question</small>{q}</span>
        <span className="eng-back"><small>Answer</small>{a}</span>
      </span>
    </button>
  )
}

// ── Calculators ─────────────────────────────────────────────────────
const num = (s: string) => { const n = parseFloat(s); return Number.isFinite(n) ? n : NaN }
const fmt = (n: number, d = 2) => (Number.isFinite(n) ? n.toLocaleString('en-MY', { maximumFractionDigits: d }) : '—')

function Field({ label, value, set, unit }: { label: string; value: string; set: (v: string) => void; unit?: string }) {
  return (
    <label className="eng-field">
      <span>{label}</span>
      <span className="eng-in"><input inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} />{unit && <em>{unit}</em>}</span>
    </label>
  )
}

const SCHED: Record<string, { od: number; walls: [string, number][] }> = {
  '1': { od: 33.4, walls: [['10S', 2.77], ['40', 3.38], ['80', 4.55], ['160', 6.35]] },
  '2': { od: 60.3, walls: [['10S', 2.77], ['40', 3.91], ['80', 5.54], ['160', 8.74]] },
  '3': { od: 88.9, walls: [['10S', 3.05], ['40', 5.49], ['80', 7.62], ['160', 11.13]] },
  '4': { od: 114.3, walls: [['10S', 3.05], ['40', 6.02], ['80', 8.56], ['120', 11.13], ['160', 13.49]] },
  '6': { od: 168.3, walls: [['10S', 3.4], ['40', 7.11], ['80', 10.97], ['120', 14.27], ['160', 18.26]] },
  '8': { od: 219.1, walls: [['10S', 3.76], ['20', 6.35], ['40', 8.18], ['80', 12.7], ['120', 18.26], ['160', 23.01]] },
  '10': { od: 273.0, walls: [['10S', 4.19], ['20', 6.35], ['40', 9.27], ['80', 15.09], ['120', 21.44], ['160', 28.58]] },
  '12': { od: 323.8, walls: [['10S', 4.57], ['20', 6.35], ['STD', 9.53], ['40', 10.31], ['80', 17.48], ['120', 25.4], ['160', 33.32]] },
}

function Calculators() {
  // wall thickness
  const [nps, setNps] = useState('6')
  const [P, setP] = useState('40')
  const [S, setS] = useState('138')
  const [E, setE] = useState('1')
  const [Y, setY] = useState('0.4')
  const [CA, setCA] = useState('3')
  const D = SCHED[nps].od
  const p = num(P) / 10 // bar → MPa
  const t = (p * D) / (2 * (num(S) * num(E) * 1 + p * num(Y)))
  const tm = t + num(CA)
  const tnom = tm / 0.875
  const pickSch = SCHED[nps].walls.find(([, w]) => w >= tnom)

  // thermal expansion
  const [L, setL] = useState('100')
  const [T1, setT1] = useState('20')
  const [T2, setT2] = useState('200')
  const [mat, setMat] = useState('11.7')
  const dL = num(mat) * 1e-6 * num(L) * 1000 * (num(T2) - num(T1))

  // guided cantilever
  const [gD, setGD] = useState('168.3')
  const [gDelta, setGDelta] = useState('50')
  const [gE, setGE] = useState('203000')
  const [gSA, setGSA] = useState('200')
  const legMm = Math.sqrt((3 * num(gE) * num(gD) * num(gDelta)) / num(gSA))

  // converter
  const [bar, setBar] = useState('10')

  return (
    <section className="eng-sec eng-calcs" style={{ ['--c' as string]: '#38BDF8' }}>
      <div className="eng-calc">
        <h2>🧱 Wall thickness — ASME B31.3 (internal pressure)</h2>
        <p className="cap">t = P·D / 2(S·E·W + P·Y), then + corrosion allowance, then ÷ 0.875 for 12.5 % mill tolerance. W = 1.0.</p>
        <div className="eng-grid">
          <label className="eng-field"><span>Pipe size (NPS)</span>
            <span className="eng-in"><select value={nps} onChange={(e) => setNps(e.target.value)}>{Object.keys(SCHED).map((k) => <option key={k} value={k}>NPS {k} (OD {SCHED[k].od} mm)</option>)}</select></span>
          </label>
          <Field label="Design pressure P" value={P} set={setP} unit="barg" />
          <Field label="Allowable stress S" value={S} set={setS} unit="MPa" />
          <Field label="Quality factor E" value={E} set={setE} />
          <Field label="Coefficient Y" value={Y} set={setY} />
          <Field label="Corrosion allowance c" value={CA} set={setCA} unit="mm" />
        </div>
        <div className="eng-result">
          <div><small>Pressure thickness t</small><b>{fmt(t)} mm</b></div>
          <div><small>With CA, tm</small><b>{fmt(tm)} mm</b></div>
          <div><small>Nominal needed (÷0.875)</small><b>{fmt(tnom)} mm</b></div>
          <div><small>Pick schedule</small><b>{pickSch ? `Sch ${pickSch[0]} (${pickSch[1]} mm)` : 'heavier than table'}</b></div>
        </div>
        <p className="eng-tip">💡 S ≈ 138 MPa is A106 Gr B near ambient temperature. Look up S at your design temperature in B31.3 Table A-1. Seamless E = 1.0, ERW E = 0.85.</p>
      </div>

      <div className="eng-calc">
        <h2>🌡️ Thermal expansion — ΔL = α · L · ΔT</h2>
        <div className="eng-grid">
          <Field label="Pipe length L" value={L} set={setL} unit="m" />
          <Field label="Installed temperature" value={T1} set={setT1} unit="°C" />
          <Field label="Operating temperature" value={T2} set={setT2} unit="°C" />
          <label className="eng-field"><span>Material (α ×10⁻⁶ /°C)</span>
            <span className="eng-in"><select value={mat} onChange={(e) => setMat(e.target.value)}>
              <option value="11.7">Carbon steel (11.7)</option>
              <option value="12.5">Cr-Mo alloy (≈12.5)</option>
              <option value="13">Duplex (≈13)</option>
              <option value="16.5">Austenitic stainless (≈16.5)</option>
            </select></span>
          </label>
        </div>
        <div className="eng-result">
          <div><small>Growth ΔL</small><b>{fmt(dL, 1)} mm</b></div>
          <div><small>Per 10 m</small><b>{fmt(dL / (num(L) / 10), 1)} mm</b></div>
        </div>
        <p className="eng-tip">💡 Use the mean coefficient from the code tables (B31.3 Appendix C) for exact values over your temperature range.</p>
      </div>

      <div className="eng-calc">
        <h2>↪️ Guided cantilever — leg length to absorb movement</h2>
        <p className="cap">L = √(3 · E · D · Δ / SA). A quick hand check for how long a perpendicular leg must be.</p>
        <div className="eng-grid">
          <Field label="Pipe OD D" value={gD} set={setGD} unit="mm" />
          <Field label="Movement to absorb Δ" value={gDelta} set={setGDelta} unit="mm" />
          <Field label="Elastic modulus E" value={gE} set={setGE} unit="MPa" />
          <Field label="Allowable range SA" value={gSA} set={setGSA} unit="MPa" />
        </div>
        <div className="eng-result">
          <div><small>Minimum leg length</small><b>{fmt(legMm / 1000, 2)} m</b></div>
        </div>
        <p className="eng-tip">💡 Hand checks are screening only — critical lines still need a CAESAR II (or similar) model.</p>
      </div>

      <div className="eng-calc">
        <h2>🔁 Quick converter</h2>
        <div className="eng-grid"><Field label="Pressure" value={bar} set={setBar} unit="bar" /></div>
        <div className="eng-result">
          <div><small>psi</small><b>{fmt(num(bar) * 14.5038, 1)}</b></div>
          <div><small>MPa</small><b>{fmt(num(bar) / 10, 3)}</b></div>
          <div><small>kPa</small><b>{fmt(num(bar) * 100, 0)}</b></div>
          <div><small>kg/cm²</small><b>{fmt(num(bar) * 1.01972, 2)}</b></div>
        </div>
        <p className="cap">1 in = 25.4 mm · 1 ft = 0.3048 m · °F = °C × 9/5 + 32 · 1 ksi = 6.895 MPa</p>
      </div>
    </section>
  )
}

function Glossary() {
  return (
    <section className="eng-sec" style={{ ['--c' as string]: '#A78BFA' }}>
      <h2 className="eng-h2">🧭 Career path (all three positions)</h2>
      <div className="eng-career">
        {CAREER.map((c, i) => (
          <div key={c.step}><span>{i + 1}</span><b>{c.step}</b><p>{c.text}</p></div>
        ))}
      </div>
      <h2 className="eng-h2">📖 Glossary</h2>
      <dl className="eng-gloss">
        {GLOSSARY.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
    </section>
  )
}
