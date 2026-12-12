'use client'

import { useEffect, useRef } from 'react'

// Animated sunset-at-sea hero for the Dashboard: a canvas sky + rolling sea with
// a shimmering sun path, and an original two-masted ship that bobs on the swell.
export default function SeaScene({ title, caption }: { title: string; caption: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let w = 0, h = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    // Seeded clouds so they don't jump between renders.
    const clouds = Array.from({ length: 6 }, (_, i) => ({
      x: (i * 0.19 + 0.05) % 1, y: 0.08 + (i % 3) * 0.09, s: 0.6 + (i % 4) * 0.25, v: 0.004 + (i % 3) * 0.002,
    }))

    const draw = (t: number) => {
      const s = t / 1000
      const horizon = h * 0.56
      const sunX = w * 0.68, sunY = horizon - h * 0.04

      // Sky
      const sky = ctx.createLinearGradient(0, 0, 0, horizon)
      sky.addColorStop(0, '#2A1B3D'); sky.addColorStop(0.35, '#7A3B4F')
      sky.addColorStop(0.7, '#E0703F'); sky.addColorStop(1, '#FFC46B')
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, horizon)

      // Sun + glow
      const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, h * 0.9)
      glow.addColorStop(0, 'rgba(255,236,170,.95)'); glow.addColorStop(0.08, 'rgba(255,200,110,.75)')
      glow.addColorStop(0.3, 'rgba(255,140,70,.25)'); glow.addColorStop(1, 'rgba(255,120,60,0)')
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, horizon)
      ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.11, 0, Math.PI * 2)
      ctx.fillStyle = '#FFE9B0'; ctx.fill()

      // Clouds drifting
      for (const c of clouds) {
        const cx = (((c.x + (still ? 0 : s * c.v)) % 1.2) - 0.1) * w
        const cy = c.y * h
        ctx.fillStyle = 'rgba(255,170,120,.28)'
        for (let k = 0; k < 4; k++) {
          ctx.beginPath()
          ctx.ellipse(cx + k * 22 * c.s, cy + Math.sin(k) * 4, 34 * c.s, 9 * c.s, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Sea
      const sea = ctx.createLinearGradient(0, horizon, 0, h)
      sea.addColorStop(0, '#C9774E'); sea.addColorStop(0.18, '#4E5470')
      sea.addColorStop(0.6, '#1E3550'); sea.addColorStop(1, '#0E1A2B')
      ctx.fillStyle = sea; ctx.fillRect(0, horizon, w, h - horizon)

      // Wave lines (perspective: tighter near horizon)
      for (let i = 0; i < 26; i++) {
        const p = i / 26
        const y = horizon + Math.pow(p, 1.7) * (h - horizon)
        const amp = 0.6 + p * 3.2
        ctx.beginPath()
        for (let x = 0; x <= w; x += 8) {
          const yy = y + Math.sin(x * (0.03 - p * 0.02) + (still ? 0 : s * (0.8 + p)) + i) * amp
          x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy)
        }
        ctx.strokeStyle = `rgba(255,190,140,${0.05 + (1 - p) * 0.12})`
        ctx.lineWidth = 1; ctx.stroke()
      }

      // Shimmering sun path on the water
      for (let i = 0; i < 70; i++) {
        const p = ((i * 0.6180339) % 1)
        const y = horizon + Math.pow(p, 1.3) * (h - horizon)
        const spread = 10 + p * w * 0.16
        const x = sunX + Math.sin(i * 12.9898 + (still ? 0 : s * 1.7)) * spread
        const len = 6 + p * 26
        const a = (0.35 + 0.4 * Math.sin(s * 3 + i)) * (1 - p * 0.6)
        ctx.fillStyle = `rgba(255,222,150,${Math.max(0, a)})`
        ctx.fillRect(x - len / 2, y, len, 1.6 + p * 1.6)
      }

      if (!still) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])

  return (
    <section className="sea" aria-label={title}>
      <canvas ref={canvasRef} className="sea-canvas" aria-hidden="true" />
      <div className="sea-ship" aria-hidden="true">
        <Ship />
        <div className="sea-ship-reflect"><Ship /></div>
      </div>
      <div className="sea-text">
        <h1 className="ph">{title}</h1>
        <p className="cap">{caption}</p>
      </div>
    </section>
  )
}

// Original brigantine: cream sails with a gold coin emblem, wine-red hull.
function Ship() {
  return (
    <svg viewBox="0 0 220 200" width="100%" height="100%">
      {/* masts */}
      <rect x="86" y="18" width="4" height="140" fill="#5A3A22" />
      <rect x="140" y="38" width="4" height="120" fill="#5A3A22" />
      {/* pennants */}
      <path className="flag" d="M90 18 L112 23 L90 29 Z" fill="#2DD4BF" />
      <path className="flag" d="M144 38 L162 42 L144 47 Z" fill="#F0855F" />
      {/* main sails */}
      <path className="sail" d="M50 40 Q88 34 126 40 Q132 80 126 112 Q88 106 50 112 Q44 76 50 40Z" fill="#F6E7C8" stroke="#C9B38A" strokeWidth="1.5" />
      <path className="sail" d="M114 58 Q142 53 170 58 Q175 88 170 116 Q142 112 114 116 Q109 86 114 58Z" fill="#F1DFBC" stroke="#C9B38A" strokeWidth="1.5" />
      {/* coin emblem */}
      <circle cx="88" cy="76" r="17" fill="#F5B83D" stroke="#B9822A" strokeWidth="2.5" />
      <text x="88" y="82" textAnchor="middle" fontSize="16" fontWeight="800" fill="#7A4E12" fontFamily="system-ui, sans-serif">RM</text>
      {/* jib */}
      <path d="M86 30 L30 128 L84 128 Z" fill="#EEDDB8" opacity=".9" />
      {/* hull */}
      <path d="M22 132 L200 132 Q192 168 160 174 L60 174 Q32 168 22 132Z" fill="#8E2F3A" />
      <path d="M26 142 L197 142" stroke="#F5B83D" strokeWidth="3" />
      <path d="M40 160 Q110 168 182 160" stroke="#5A1E26" strokeWidth="3" fill="none" />
      {[64, 92, 120, 148].map(x => <circle key={x} cx={x} cy={152} r="3.5" fill="#2A1B1E" />)}
      {/* bowsprit */}
      <path d="M22 132 L4 120" stroke="#5A3A22" strokeWidth="4" />
    </svg>
  )
}
