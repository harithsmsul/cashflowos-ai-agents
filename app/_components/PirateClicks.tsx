'use client'
import { useEffect } from 'react'

// 🏴‍☠️ Pirate click effects. Every button or link you click fires a little
// pirate moment where you clicked:
//   • money-in tabs (Cash In, Customers, Leads) → a burst of gold coins
//   • Cash Out, Approvals, Admin, Engineering → a cannon fires: BOOM!
//   • everything else → a cannon shot or a sea splash
// Pure decoration: it never blocks the click, and it switches itself off for
// people who ask their device for reduced motion.

const CANNON = `<svg width="64" height="48" viewBox="0 0 64 48" aria-hidden="true">
  <g class="pc-barrel"><rect x="14" y="12" width="38" height="14" rx="6" fill="#23262E" transform="rotate(-24 22 20)"/>
  <rect x="44" y="4" width="8" height="16" rx="3" fill="#3A3F48" transform="rotate(-24 22 20)"/>
  <rect x="20" y="13" width="4" height="12" fill="#F5B83D" transform="rotate(-24 22 20)"/></g>
  <path d="M8 30 h30 l-4 10 h-22 z" fill="#8B5A2B" stroke="#5A3A22" stroke-width="2"/>
  <circle cx="14" cy="40" r="6" fill="#5A3A22"/><circle cx="14" cy="40" r="2" fill="#C79B67"/>
  <circle cx="32" cy="40" r="6" fill="#5A3A22"/><circle cx="32" cy="40" r="2" fill="#C79B67"/>
</svg>`

const SHOUTS = ['BOOM!', 'KABOOM!', 'Arr!', 'Fire!', 'Ahoy!']
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

export default function PirateClicks() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const layer = document.createElement('div')
    layer.className = 'pc-layer'
    layer.setAttribute('aria-hidden', 'true')
    document.body.appendChild(layer)
    let live = 0

    const el = (cls: string, x: number, y: number, html = '') => {
      const d = document.createElement('div')
      d.className = cls
      d.style.left = `${x}px`
      d.style.top = `${y}px`
      d.innerHTML = html
      layer.appendChild(d)
      return d
    }
    const gone = (d: HTMLElement, ms: number) => setTimeout(() => d.remove(), ms)

    const shout = (x: number, y: number, text: string, color = '#F5B83D') => {
      const s = el('pc-shout', x, y, text)
      s.style.color = color
      s.animate(
        [{ transform: 'translate(-50%,-50%) scale(.3) rotate(-8deg)', opacity: 0 },
         { transform: 'translate(-50%,-90%) scale(1.15) rotate(-4deg)', opacity: 1, offset: 0.25 },
         { transform: 'translate(-50%,-160%) scale(1) rotate(-2deg)', opacity: 0 }],
        { duration: 900, easing: 'ease-out' },
      )
      gone(s, 950)
    }

    const smoke = (x: number, y: number, n: number) => {
      for (let k = 0; k < n; k++) {
        const p = el('pc-smoke', x, y)
        const dx = (Math.random() - 0.3) * 60, dy = -20 - Math.random() * 50, sz = 0.6 + Math.random() * 0.9
        p.animate(
          [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0.9 },
           { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${sz * 2.2})`, opacity: 0 }],
          { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' },
        )
        gone(p, 1500)
      }
    }

    const cannon = (x: number, y: number) => {
      const c = el('pc-cannon', x, y, CANNON)
      c.animate(
        [{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
         { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.18 },
         { transform: 'translate(-62%,-46%) scale(1)', opacity: 1, offset: 0.3 }, // recoil
         { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.55 },
         { transform: 'translate(-50%,-50%) scale(.9)', opacity: 0 }],
        { duration: 1100, easing: 'ease-out' },
      )
      gone(c, 1150)
      // muzzle is up and to the right of the cannon's centre
      const mx = x + 22, my = y - 20
      setTimeout(() => {
        const f = el('pc-flash', mx, my)
        f.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }], { duration: 300, easing: 'ease-out' })
        gone(f, 320)
        const b = el('pc-ball', mx, my)
        const tx = 160 + Math.random() * 120, ty = -(110 + Math.random() * 80)
        b.animate(
          [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
           { transform: `translate(calc(-50% + ${tx * 0.55}px), calc(-50% + ${ty}px)) scale(.8)`, opacity: 1, offset: 0.55 },
           { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty * 0.55}px)) scale(.5)`, opacity: 0 }],
          { duration: 700, easing: 'linear' },
        )
        gone(b, 720)
        smoke(mx, my, 6)
        shout(x, y - 34, pick(SHOUTS))
      }, 230)
    }

    const coins = (x: number, y: number) => {
      for (let k = 0; k < 12; k++) {
        const c = el('pc-coin', x, y, k % 4 === 0 ? 'RM' : '')
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2
        const up = 70 + Math.random() * 80
        const dx = Math.cos(ang) * up, dy = Math.sin(ang) * up
        c.animate(
          [{ transform: 'translate(-50%,-50%) rotateY(0deg) scale(.4)', opacity: 1 },
           { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotateY(540deg) scale(1)`, opacity: 1, offset: 0.45 },
           { transform: `translate(calc(-50% + ${dx * 1.4}px), calc(-50% + ${dy + 130}px)) rotateY(1080deg) scale(.9)`, opacity: 0 }],
          { duration: 1000 + Math.random() * 300, easing: 'cubic-bezier(.25,.6,.45,1)' },
        )
        gone(c, 1350)
      }
      shout(x, y - 30, pick(['Treasure!', 'Ka-ching!', 'Gold!']), '#FFD66B')
    }

    const splash = (x: number, y: number) => {
      const ring = el('pc-ring', x, y)
      ring.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(2.4)', opacity: 0 }], { duration: 700, easing: 'ease-out' })
      gone(ring, 720)
      for (let k = 0; k < 10; k++) {
        const d = el('pc-drop', x, y)
        const dx = (Math.random() - 0.5) * 120, up = 40 + Math.random() * 60
        d.animate(
          [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
           { transform: `translate(calc(-50% + ${dx * 0.6}px), calc(-50% - ${up}px)) scale(1)`, opacity: 1, offset: 0.45 },
           { transform: `translate(calc(-50% + ${dx}px), calc(-50% + 30px)) scale(.6)`, opacity: 0 }],
          { duration: 800 + Math.random() * 200, easing: 'cubic-bezier(.3,.7,.5,1)' },
        )
        gone(d, 1050)
      }
      shout(x, y - 30, pick(['Splash!', 'Ahoy!', 'Arr!']), '#7DD3FC')
    }

    const onClick = (e: MouseEvent) => {
      const t = (e.target as HTMLElement | null)?.closest('a, button, [role="button"], summary') as HTMLElement | null
      if (!t || t.closest('.world-pad, .world-act, .no-fx')) return
      if (live > 6) return
      live++
      setTimeout(() => { live-- }, 900)
      // keyboard "clicks" have no position: use the middle of the element
      let x = e.clientX, y = e.clientY
      if (!x && !y) { const r = t.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2 }
      const href = (t.getAttribute('href') ?? '') + ' ' + (t.textContent ?? '').toLowerCase()
      if (/cash-in|customers|leads|cash in|treasure|rm /.test(href)) coins(x, y)
      else if (/cash-out|approvals|admin|engineering|cash out/.test(href)) cannon(x, y)
      else (Math.random() < 0.55 ? cannon : splash)(x, y)
    }
    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      layer.remove()
    }
  }, [])
  return null
}
