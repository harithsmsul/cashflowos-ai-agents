import type * as T from 'three'

// An original low-poly pirate crew for the 3D Dashboard — one character per
// department island. Each is built from simple shapes, holds a prop that fits
// its job, and has its own little idle animation.

type Hat = 'tricorne' | 'bicorne' | 'bandana' | 'cap' | 'cap-back' | 'beanie' | 'captain'
type Prop = 'coin' | 'ledger' | 'spyglass' | 'camera' | 'clipboard' | 'bell' | 'keys' | 'none'
type Anim = 'cross' | 'walk' | 'wave' | 'write' | 'lookout' | 'film' | 'ring' | 'jingle' | 'salute' | 'hover' | 'fly' | 'jump' | 'cheer'

type CrewDef = {
  role: string
  skin: string
  shirt: string
  pants: string
  hat: Hat
  hatColor: string
  trim?: string // gold trim / epaulettes
  beard?: string
  hair?: string
  coat?: string
  prop: Prop
  anim: Anim
  bot?: boolean
}

export const CREW: Record<string, CrewDef> = {
  cash_in: { role: 'Captain', skin: '#C68A5E', shirt: '#E9E2D0', coat: '#1F3A5F', pants: '#3A3F4B', hat: 'tricorne', hatColor: '#1B1E26', trim: '#F5B83D', hair: '#2A1C14', prop: 'coin', anim: 'wave' },
  cash_out: { role: 'Quartermaster', skin: '#F1C7A0', shirt: '#8E2F3A', pants: '#3B3B45', hat: 'bandana', hatColor: '#F5B83D', hair: '#7A4A2A', prop: 'ledger', anim: 'write' },
  lead: { role: 'Lookout', skin: '#8D5A3B', shirt: '#E9D27A', pants: '#2B4C7E', hat: 'cap', hatColor: '#2DD4BF', prop: 'spyglass', anim: 'lookout' },
  customer: { role: 'Harbour host', skin: '#E8B48E', shirt: '#3DD68C', pants: '#5A3A22', hat: 'beanie', hatColor: '#F0855F', hair: '#C9822F', prop: 'none', anim: 'wave' },
  content: { role: 'Filmmaker', skin: '#B97A55', shirt: '#C04FD1', pants: '#1F2430', hat: 'cap-back', hatColor: '#15181F', prop: 'camera', anim: 'film' },
  task: { role: 'Bosun', skin: '#D9A27C', shirt: '#7C6BD6', pants: '#3B3B45', hat: 'bandana', hatColor: '#F4F1EA', beard: '#8C8C8C', prop: 'clipboard', anim: 'write' },
  approvals: { role: 'Bell-ringer', skin: '#F3D2B5', shirt: '#F0855F', pants: '#2B2F3A', hat: 'cap', hatColor: '#8E2F3A', hair: '#3A2A1E', prop: 'bell', anim: 'ring' },
  employees: { role: 'Helper bot', skin: '#E9ECF2', shirt: '#2DD4BF', pants: '#2DD4BF', hat: 'cap', hatColor: '#2DD4BF', prop: 'none', anim: 'hover', bot: true },
  vault: { role: 'Vault keeper', skin: '#6B4430', shirt: '#94A3B8', pants: '#2B2F3A', hat: 'beanie', hatColor: '#3A3F48', beard: '#1E1A18', prop: 'keys', anim: 'jingle' },
  // The player / ship skipper: wide navy captain hat with a gold coin badge,
  // open teal jacket over a white tee, rolled dark trousers. Arms crossed.
  skipper: { role: 'Skipper', skin: '#E2AE86', shirt: '#F4F1EA', coat: '#14786E', pants: '#2B2F3A', hat: 'captain', hatColor: '#1D4E89', hair: '#1B1E26', prop: 'none', anim: 'cross' },
  admin: { role: 'Admiral', skin: '#E0AC85', shirt: '#F4F1EA', coat: '#F4F1EA', pants: '#1F3A5F', hat: 'bicorne', hatColor: '#1F3A5F', trim: '#F5B83D', beard: '#B9B4AA', prop: 'spyglass', anim: 'salute' },
}

export type CrewMember = {
  root: T.Group
  body: T.Group
  head: T.Object3D
  armL: T.Group
  armR: T.Group
  prop?: T.Object3D
  anim: Anim
}

export function makeCrew(THREE: typeof import('three'), key: string, shadows: boolean): CrewMember | null {
  const d = CREW[key]
  if (!d) return null
  const std = (color: string, extra: Partial<T.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, ...extra })
  const add = (parent: T.Object3D, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m)
    o.position.set(x, y, z)
    o.castShadow = shadows
    parent.add(o)
    return o
  }
  const gold = std('#F5B83D', { metalness: 0.6, roughness: 0.35, emissive: '#6B4800', emissiveIntensity: 0.25 })
  const dark = std('#1B1E26')

  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  // ── Helper bot (AI Employees island) ───────────────────────────
  if (d.bot) {
    const teal = std(d.shirt, { metalness: 0.3, roughness: 0.4 })
    add(body, new THREE.SphereGeometry(0.55, 10, 8), teal, 0, 1.3, 0)
    const head = new THREE.Group()
    head.position.y = 2.15
    body.add(head)
    add(head, new THREE.BoxGeometry(0.9, 0.62, 0.7), std('#E9ECF2'), 0, 0, 0)
    const eye = std('#38BDF8', { emissive: '#38BDF8', emissiveIntensity: 1.5 })
    add(head, new THREE.SphereGeometry(0.1, 8, 6), eye, -0.2, 0.03, 0.36)
    add(head, new THREE.SphereGeometry(0.1, 8, 6), eye, 0.2, 0.03, 0.36)
    add(head, new THREE.CylinderGeometry(0.03, 0.03, 0.35, 5), dark, 0, 0.48, 0)
    add(head, new THREE.SphereGeometry(0.09, 8, 6), std('#F0855F', { emissive: '#F0855F', emissiveIntensity: 1 }), 0, 0.68, 0)
    const armL = new THREE.Group(); armL.position.set(-0.6, 1.45, 0); body.add(armL)
    const armR = new THREE.Group(); armR.position.set(0.6, 1.45, 0); body.add(armR)
    add(armL, new THREE.BoxGeometry(0.16, 0.55, 0.16), teal, 0, -0.25, 0)
    add(armR, new THREE.BoxGeometry(0.16, 0.55, 0.16), teal, 0, -0.25, 0)
    add(body, new THREE.ConeGeometry(0.3, 0.5, 8), std('#38BDF8', { emissive: '#38BDF8', emissiveIntensity: 0.8, transparent: true, opacity: 0.7 }), 0, 0.55, 0).rotation.x = Math.PI
    return { root, body, head, armL, armR, anim: d.anim }
  }

  const skin = std(d.skin)
  const shirt = std(d.shirt)
  const pants = std(d.pants)

  // Legs + boots
  for (const x of [-0.2, 0.2]) {
    add(body, new THREE.BoxGeometry(0.3, 0.95, 0.32), pants, x, 0.62, 0)
    add(body, new THREE.BoxGeometry(0.34, 0.22, 0.46), dark, x, 0.11, 0.05)
  }
  // Torso, belt, optional coat
  add(body, new THREE.BoxGeometry(0.92, 1.05, 0.55), shirt, 0, 1.6, 0)
  add(body, new THREE.BoxGeometry(0.96, 0.14, 0.6), std('#5A3A22'), 0, 1.12, 0)
  add(body, new THREE.BoxGeometry(0.2, 0.16, 0.06), gold, 0, 1.12, 0.31)
  if (d.coat) {
    add(body, new THREE.BoxGeometry(1.02, 1.25, 0.5), std(d.coat), 0, 1.45, -0.06)
    add(body, new THREE.BoxGeometry(0.06, 1.0, 0.04), d.trim ? std(d.trim) : shirt, -0.28, 1.55, 0.29)
    add(body, new THREE.BoxGeometry(0.06, 1.0, 0.04), d.trim ? std(d.trim) : shirt, 0.28, 1.55, 0.29)
  }
  if (d.trim) {
    add(body, new THREE.BoxGeometry(0.34, 0.08, 0.4), std(d.trim), -0.5, 2.12, 0) // epaulettes
    add(body, new THREE.BoxGeometry(0.34, 0.08, 0.4), std(d.trim), 0.5, 2.12, 0)
  }

  // Head
  const head = new THREE.Group()
  head.position.y = 2.6
  body.add(head)
  add(head, new THREE.SphereGeometry(0.4, 16, 12), std(d.skin, { flatShading: false }), 0, 0, 0).scale.set(1, 0.98, 0.92)
  // Chibi face: big shiny eyes, rosy cheeks, small smile
  const eyeWhite = std('#FFFFFF', { flatShading: false, roughness: 0.3 })
  const pupil = std('#1B1E26', { flatShading: false, roughness: 0.2 })
  const shine = new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
  for (const sx of [-0.15, 0.15]) {
    add(head, new THREE.SphereGeometry(0.11, 12, 10), eyeWhite, sx, 0.04, 0.3).scale.set(1, 1.25, 0.5)
    add(head, new THREE.SphereGeometry(0.075, 12, 10), pupil, sx, 0.03, 0.345).scale.set(1, 1.3, 0.5)
    add(head, new THREE.SphereGeometry(0.025, 6, 5), shine, sx + 0.025, 0.08, 0.38)
    add(head, new THREE.SphereGeometry(0.06, 8, 6), std('#F28B8B', { transparent: true, opacity: 0.55 }), sx * 1.6, -0.12, 0.31).scale.set(1, 0.6, 0.3)
  }
  add(head, new THREE.TorusGeometry(0.06, 0.018, 5, 10, Math.PI), std('#7A3B2E'), 0, -0.15, 0.32).rotation.z = Math.PI // smile
  if (d.hair) add(head, new THREE.BoxGeometry(0.7, 0.22, 0.66), std(d.hair), 0, 0.28, -0.04)
  if (d.beard) add(head, new THREE.BoxGeometry(0.62, 0.3, 0.2), std(d.beard), 0, -0.3, 0.24)

  // Hats
  const hatM = std(d.hatColor)
  switch (d.hat) {
    case 'tricorne': {
      const h = add(head, new THREE.CylinderGeometry(0.62, 0.62, 0.1, 3), hatM, 0, 0.42, 0)
      h.rotation.y = Math.PI / 2
      add(head, new THREE.CylinderGeometry(0.3, 0.36, 0.34, 8), hatM, 0, 0.6, 0)
      if (d.trim) add(head, new THREE.TorusGeometry(0.36, 0.03, 4, 12), std(d.trim), 0, 0.46, 0).rotation.x = Math.PI / 2
      break
    }
    case 'bicorne': {
      const h = add(head, new THREE.CylinderGeometry(0.45, 0.45, 0.16, 3, 1, false, 0, Math.PI), hatM, 0, 0.55, 0)
      h.rotation.set(Math.PI / 2, 0, 0)
      h.scale.set(1.5, 1, 1)
      if (d.trim) add(head, new THREE.SphereGeometry(0.09, 8, 6), std(d.trim), 0, 0.72, 0.1)
      break
    }
    case 'bandana': {
      add(head, new THREE.BoxGeometry(0.72, 0.24, 0.68), hatM, 0, 0.3, 0)
      add(head, new THREE.ConeGeometry(0.1, 0.32, 4), hatM, 0.1, 0.2, -0.44).rotation.x = -1.2
      break
    }
    case 'cap':
    case 'cap-back': {
      add(head, new THREE.SphereGeometry(0.38, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hatM, 0, 0.32, 0)
      add(head, new THREE.BoxGeometry(0.42, 0.05, 0.3), hatM, 0, 0.33, d.hat === 'cap' ? 0.42 : -0.42)
      break
    }
    case 'captain': {
      add(head, new THREE.CylinderGeometry(0.78, 0.8, 0.05, 20), hatM, 0, 0.3, 0) // wide brim
      add(head, new THREE.SphereGeometry(0.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), hatM, 0, 0.3, 0).scale.y = 0.9
      add(head, new THREE.CylinderGeometry(0.405, 0.405, 0.1, 18), gold, 0, 0.37, 0) // gold band
      add(head, new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), gold, 0, 0.5, 0.36).rotation.x = Math.PI / 2 // coin badge
      break
    }
    case 'beanie': {
      add(head, new THREE.SphereGeometry(0.39, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hatM, 0, 0.3, 0)
      add(head, new THREE.SphereGeometry(0.11, 8, 6), std('#F4F1EA'), 0, 0.72, 0)
      break
    }
  }

  // Arms (pivot at the shoulder so they can wave)
  const arm = (x: number) => {
    const g = new THREE.Group()
    g.position.set(x, 2.05, 0)
    body.add(g)
    add(g, new THREE.BoxGeometry(0.24, 0.85, 0.26), d.coat ? std(d.coat) : shirt, 0, -0.42, 0)
    add(g, new THREE.BoxGeometry(0.22, 0.22, 0.22), skin, 0, -0.92, 0)
    return g
  }
  const armL = arm(-0.6)
  const armR = arm(0.6)

  // Prop in the right hand
  let prop: T.Object3D | undefined
  const hand = new THREE.Group()
  hand.position.set(0, -0.98, 0.12)
  armR.add(hand)
  switch (d.prop) {
    case 'coin': {
      const c = add(hand, new THREE.CylinderGeometry(0.3, 0.3, 0.08, 14), gold, 0, -0.1, 0.1)
      c.rotation.x = Math.PI / 2
      prop = c
      break
    }
    case 'ledger': {
      prop = add(hand, new THREE.BoxGeometry(0.5, 0.62, 0.1), std('#7A4526'), 0, -0.05, 0.12)
      add(hand, new THREE.BoxGeometry(0.44, 0.56, 0.02), std('#F3E6C8'), 0, -0.05, 0.18)
      break
    }
    case 'spyglass': {
      const s = new THREE.Group()
      add(s, new THREE.CylinderGeometry(0.07, 0.1, 0.9, 8), std('#8B5A2B'), 0, 0, 0)
      add(s, new THREE.CylinderGeometry(0.11, 0.11, 0.12, 8), gold, 0, 0.42, 0)
      s.position.set(0, -0.1, 0.2)
      s.rotation.x = Math.PI / 2
      hand.add(s)
      prop = s
      break
    }
    case 'camera': {
      const cam = new THREE.Group()
      add(cam, new THREE.BoxGeometry(0.55, 0.38, 0.4), dark, 0, 0, 0)
      add(cam, new THREE.CylinderGeometry(0.13, 0.15, 0.3, 10), std('#333A45'), 0, 0, 0.32).rotation.x = Math.PI / 2
      add(cam, new THREE.SphereGeometry(0.06, 6, 5), std('#FF6B6B', { emissive: '#FF6B6B', emissiveIntensity: 1.5 }), 0.2, 0.15, 0.2)
      cam.position.set(-0.1, 0.05, 0.25)
      hand.add(cam)
      prop = cam
      break
    }
    case 'clipboard': {
      prop = add(hand, new THREE.BoxGeometry(0.48, 0.62, 0.05), std('#C9A36B'), 0, -0.05, 0.12)
      for (let k = 0; k < 3; k++) add(hand, new THREE.BoxGeometry(0.3, 0.05, 0.02), std(k < 2 ? '#3DD68C' : '#5A3A22'), 0, 0.1 - k * 0.15, 0.16)
      break
    }
    case 'bell': {
      const b = new THREE.Group()
      add(b, new THREE.CylinderGeometry(0.04, 0.04, 0.3, 5), std('#5A3A22'), 0, 0.05, 0)
      add(b, new THREE.ConeGeometry(0.22, 0.32, 10, 1, true), gold, 0, -0.22, 0)
      b.position.set(0, -0.12, 0.1)
      hand.add(b)
      prop = b
      break
    }
    case 'keys': {
      const k = new THREE.Group()
      add(k, new THREE.TorusGeometry(0.16, 0.03, 5, 12), gold, 0, 0, 0)
      for (let i = 0; i < 3; i++) {
        const key = add(k, new THREE.BoxGeometry(0.05, 0.3, 0.03), gold, -0.1 + i * 0.1, -0.25, 0)
        key.rotation.z = (i - 1) * 0.35
      }
      k.position.set(0, -0.15, 0.1)
      hand.add(k)
      prop = k
      break
    }
  }

  head.scale.setScalar(1.65)
  head.position.y = 2.72
  body.scale.set(1, 0.92, 1)
  return { root, body, head, armL, armR, prop, anim: d.anim }
}

// One animation step. `t` = seconds, `i` = island index (phase offset),
// `alert` = this department needs attention (bell rings harder, etc.).
export function animateCrew(c: CrewMember, t: number, i: number, alert: boolean) {
  const p = t + i * 0.7
  c.body.position.y = Math.abs(Math.sin(p * 1.6)) * 0.05
  c.head.rotation.y = Math.sin(p * 0.6) * 0.25
  c.armL.rotation.set(0, 0, 0.08)
  c.armR.rotation.set(0, 0, -0.08)
  switch (c.anim) {
    case 'cross':
      c.armL.rotation.set(-1.35, 0, -0.75)
      c.armR.rotation.set(-1.25, 0, 0.75)
      c.head.rotation.y = Math.sin(p * 0.5) * 0.3
      break
    case 'walk':
      c.body.position.y = Math.abs(Math.sin(p * 9)) * 0.12
      c.armL.rotation.x = Math.sin(p * 9) * 0.7
      c.armR.rotation.x = -Math.sin(p * 9) * 0.7
      c.head.rotation.y = 0
      break
    case 'wave':
      c.armR.rotation.z = 2.6 + Math.sin(p * 6) * 0.35
      c.armL.rotation.z = 0.1
      break
    case 'write':
      c.armL.rotation.x = -1.1
      c.armL.rotation.z = -0.4
      c.armR.rotation.x = -0.9 + Math.sin(p * 9) * 0.08
      c.armR.rotation.z = 0.35
      c.head.rotation.x = 0.25
      break
    case 'lookout':
      c.armR.rotation.x = -1.75
      c.armR.rotation.z = 0.45
      c.head.rotation.y = Math.sin(p * 0.5) * 0.6
      c.body.rotation.y = Math.sin(p * 0.5) * 0.35
      break
    case 'film':
      c.armR.rotation.x = -1.55
      c.armR.rotation.z = 0.5
      c.armL.rotation.x = -1.4
      c.armL.rotation.z = -0.5
      c.body.rotation.y = Math.sin(p * 0.8) * 0.5
      break
    case 'ring': {
      const amt = alert ? 0.9 : 0.25
      c.armR.rotation.z = 2.4 + Math.sin(p * (alert ? 12 : 3)) * amt * 0.4
      if (c.prop) c.prop.rotation.z = Math.sin(p * (alert ? 12 : 3)) * amt
      break
    }
    case 'jingle':
      c.armR.rotation.x = -0.8
      c.armR.rotation.z = 0.2
      if (c.prop) c.prop.rotation.z = Math.sin(p * 14) * 0.35
      break
    case 'salute':
      c.armR.rotation.x = -0.4
      c.armR.rotation.z = 2.5
      c.armL.rotation.x = -0.5
      c.body.position.y = 0
      break
    case 'fly': // arms stretched up and forward, like flying
      c.armL.rotation.set(-2.9, 0, -0.2)
      c.armR.rotation.set(-2.9, 0, 0.2)
      c.body.position.y = 0
      c.head.rotation.set(0, 0, 0)
      break
    case 'jump': // arms flung up
      c.armL.rotation.set(0, 0, -2.4)
      c.armR.rotation.set(0, 0, 2.4)
      c.body.position.y = 0
      break
    case 'cheer': // both arms waving above the head
      c.armL.rotation.z = -2.5 - Math.sin(p * 10) * 0.35
      c.armR.rotation.z = 2.5 + Math.sin(p * 10) * 0.35
      c.body.position.y = Math.abs(Math.sin(p * 10)) * 0.18
      break
    case 'hover':
      c.body.position.y = 0.35 + Math.sin(p * 2.4) * 0.25
      c.armL.rotation.z = 0.5 + Math.sin(p * 4) * 0.3
      c.armR.rotation.z = -0.5 - Math.sin(p * 4) * 0.3
      c.body.rotation.y = Math.sin(p * 1.2) * 0.4
      break
  }
}
