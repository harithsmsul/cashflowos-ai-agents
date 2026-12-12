'use client'

import { useEffect, useRef } from 'react'

// Gives every direct child card a 3D tilt that follows the pointer, plus a light sheen.
export default function Tilt3D({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const cards = Array.from(root.children) as HTMLElement[]
    const offs: Array<() => void> = []
    for (const el of cards) {
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width - 0.5
        const y = (e.clientY - r.top) / r.height - 0.5
        el.style.transform = `perspective(700px) rotateX(${(-y * 14).toFixed(2)}deg) rotateY(${(x * 16).toFixed(2)}deg) translateZ(14px)`
        el.style.setProperty('--mx', `${(x + 0.5) * 100}%`)
        el.style.setProperty('--my', `${(y + 0.5) * 100}%`)
      }
      const leave = () => { el.style.transform = '' }
      el.addEventListener('pointermove', move)
      el.addEventListener('pointerleave', leave)
      offs.push(() => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave) })
    }
    return () => offs.forEach(f => f())
  }, [])

  return <div ref={ref} className={className}>{children}</div>
}
