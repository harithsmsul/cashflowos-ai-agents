import type * as T from 'three'

// Original "grand" landmarks for the 3D Dashboard islands. Each is our own
// design: a harbour citadel, a blossom pagoda, a turtle-back village, a gold
// mint, a cliff keep, a floating sky garden and a ring of glowing stones.

export type Grand = {
  g: T.Group
  height: number // where the floating label sits
  replaceBase?: boolean // the landmark IS the island (no sand disc)
  update?: (t: number, dt: number, alert: boolean) => void
}

type Kit = {
  THREE: typeof import('three')
  std: (c: string, extra?: Partial<T.MeshStandardMaterialParameters>) => T.MeshStandardMaterial
  mesh: (g: T.BufferGeometry, m: T.Material, x?: number, y?: number, z?: number) => T.Mesh
  gold: T.Material
  small: boolean
}

export function buildGrand(kit: Kit, key: string): Grand | null {
  switch (key) {
    case 'admin': return citadel(kit)
    case 'content': return pagoda(kit)
    case 'customer': return turtle(kit)
    case 'cash_in': return mint(kit)
    case 'vault': return cliffKeep(kit)
    case 'employees': return skyGarden(kit)
    case 'approvals': return glowStones(kit)
  }
  return null
}

// A coin emblem texture used on banners and pediments.
function coinTexture(THREE: typeof import('three'), bg: string) {
  const c = document.createElement('canvas')
  c.width = 128; c.height = 128
  const x = c.getContext('2d')!
  x.fillStyle = bg; x.fillRect(0, 0, 128, 128)
  x.beginPath(); x.arc(64, 64, 42, 0, Math.PI * 2); x.fillStyle = '#F5B83D'; x.fill()
  x.lineWidth = 6; x.strokeStyle = '#B9822A'; x.stroke()
  x.fillStyle = '#7A4E12'; x.font = 'bold 34px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.fillText('RM', 64, 66)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ── 🛡️ Admin: white harbour citadel with corner bastions ─────────────
function citadel({ THREE, std, mesh, gold }: Kit): Grand {
  const g = new THREE.Group()
  const stone = std('#E6ECEF', { roughness: 0.85 })
  const stone2 = std('#CBD5DB', { roughness: 0.9 })
  const roof = std('#2C8C8A', { roughness: 0.6 })
  const dark = std('#2A3340')
  // outer square wall + crenellations
  for (const [x, z, w, d] of [[0, -4.2, 8.4, 0.8], [0, 4.2, 8.4, 0.8], [-4.2, 0, 0.8, 8.4], [4.2, 0, 0.8, 8.4]] as const) {
    g.add(mesh(new THREE.BoxGeometry(w, 2.4, d), stone, x, 1.2, z))
    const n = 7
    for (let k = 0; k < n; k++) {
      const u = -0.5 + (k + 0.5) / n
      g.add(mesh(new THREE.BoxGeometry(w > d ? 0.6 : 0.9, 0.5, w > d ? 0.9 : 0.6), stone, x + (w > d ? u * w : 0), 2.65, z + (w > d ? 0 : u * d)))
    }
  }
  // corner bastions with teal cones
  for (const [x, z] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) {
    g.add(mesh(new THREE.CylinderGeometry(1.2, 1.4, 4.2, 12), stone2, x, 2.1, z))
    g.add(mesh(new THREE.ConeGeometry(1.45, 1.8, 12), roof, x, 5.1, z))
    // a little cannon poking out
    const c = mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.1, 8), dark, x * 1.22, 1.8, z * 1.22)
    c.rotation.z = Math.PI / 2
    c.lookAt(x * 3, 1.8, z * 3)
    c.rotateX(Math.PI / 2)
    g.add(c)
  }
  // inner keep: two tiers + pitched roof + clock-coin
  g.add(mesh(new THREE.BoxGeometry(4.6, 3.6, 4.6), stone, 0, 1.8, 0))
  g.add(mesh(new THREE.BoxGeometry(3.4, 2.4, 3.4), stone2, 0, 4.8, 0))
  const r1 = mesh(new THREE.ConeGeometry(3.5, 2.2, 4), roof, 0, 7.1, 0)
  r1.rotation.y = Math.PI / 4
  g.add(r1)
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 5), dark, 0, 8.9, 0))
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshStandardMaterial({ map: coinTexture(THREE, '#E6ECEF') }))
  banner.position.set(0, 4.9, 1.72)
  g.add(banner)
  // windows + gate
  for (let k = -1; k <= 1; k++) g.add(mesh(new THREE.BoxGeometry(0.4, 0.7, 0.05), dark, k * 1.2, 2.6, 2.33))
  g.add(mesh(new THREE.BoxGeometry(1.6, 1.8, 0.3), std('#6B4A2E'), 0, 0.9, 4.45))
  g.add(mesh(new THREE.BoxGeometry(1.9, 0.25, 0.4), gold, 0, 1.9, 4.5))
  // pennants
  const pennants: T.Mesh[] = []
  for (const [x, z] of [[-4.2, -4.2], [4.2, 4.2]]) {
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 5), dark, x, 6.6, z))
    const p = mesh(new THREE.PlaneGeometry(1.2, 0.5, 4, 1), new THREE.MeshStandardMaterial({ color: '#FFFFFF', side: THREE.DoubleSide }), x + 0.6, 7.2, z)
    g.add(p); pennants.push(p)
  }
  return {
    g, height: 13,
    update: (t) => pennants.forEach((p, i) => { p.rotation.y = Math.sin(t * 3 + i) * 0.35 }),
  }
}

// ── 🎬 Content: three-tier pagoda beside a cherry-blossom tree ───────
function pagoda({ THREE, std, mesh, gold, small }: Kit): Grand {
  const g = new THREE.Group()
  const wall = std('#F4EFE6')
  const roof = std('#2E3A4A', { roughness: 0.6 })
  const red = std('#C8323C')
  g.add(mesh(new THREE.BoxGeometry(5.2, 0.8, 5.2), std('#A8A29A'), 0, 0.4, 0))
  let y = 0.8
  ;[[3.4, 1.8, 3.2], [2.7, 1.5, 2.6], [2.0, 1.3, 2.0]].forEach(([w, h, rw]) => {
    g.add(mesh(new THREE.BoxGeometry(w, h, w), wall, 0, y + h / 2, 0))
    g.add(mesh(new THREE.BoxGeometry(w + 0.04, 0.18, w + 0.04), red, 0, y + h - 0.1, 0))
    const r = mesh(new THREE.ConeGeometry(rw * 1.25, 0.9, 4), roof, 0, y + h + 0.4, 0)
    r.rotation.y = Math.PI / 4
    r.scale.set(1, 1, 1)
    g.add(r)
    y += h + 0.6
  })
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.4, 6), gold, 0, y + 0.4, 0))
  // red gate in front
  for (const x of [-1.3, 1.3]) g.add(mesh(new THREE.CylinderGeometry(0.15, 0.17, 2.6, 8), red, x, 1.3, 3.4))
  g.add(mesh(new THREE.BoxGeometry(3.6, 0.25, 0.35), red, 0, 2.7, 3.4))
  g.add(mesh(new THREE.BoxGeometry(3.0, 0.18, 0.25), red, 0, 2.2, 3.4))
  // cherry tree
  const trunk = std('#6B4430')
  const tree = new THREE.Group()
  tree.position.set(-3.6, 0, -1.2)
  let px = 0, py = 0
  for (let k = 0; k < 4; k++) {
    const s = mesh(new THREE.CylinderGeometry(0.28 - k * 0.04, 0.34 - k * 0.04, 1.6, 6), trunk, px, py + 0.8, 0)
    s.rotation.z = 0.18 + k * 0.08
    tree.add(s)
    px -= Math.sin(s.rotation.z) * 1.5
    py += Math.cos(s.rotation.z) * 1.5
  }
  const pinks = [std('#F7B6D2'), std('#F29CC4'), std('#FBD3E4')]
  for (let k = 0; k < 9; k++) {
    const b = mesh(new THREE.IcosahedronGeometry(1.1 + (k % 3) * 0.35, 1), pinks[k % 3], px + Math.cos(k * 1.9) * 1.7, py + Math.sin(k * 2.3) * 0.7 + 0.4, Math.sin(k * 1.3) * 1.5)
    tree.add(b)
  }
  g.add(tree)
  // falling petals
  const N = small ? 40 : 90
  const pos = new Float32Array(N * 3)
  const seed = (k: number) => {
    pos[k * 3] = px - 3.6 + (Math.random() - 0.5) * 6
    pos[k * 3 + 1] = py + Math.random() * 2
    pos[k * 3 + 2] = -1.2 + (Math.random() - 0.5) * 5
  }
  for (let k = 0; k < N; k++) { seed(k); pos[k * 3 + 1] = Math.random() * (py + 1) }
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const petals = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#FFC4DD', size: 0.22 }))
  g.add(petals)
  return {
    g, height: 13.5,
    update: (t, dt) => {
      for (let k = 0; k < N; k++) {
        pos[k * 3 + 1] -= dt * (0.6 + (k % 5) * 0.12)
        pos[k * 3] += Math.sin(t * 2 + k) * dt * 0.6
        if (pos[k * 3 + 1] < 0.8) seed(k)
      }
      pg.attributes.position.needsUpdate = true
    },
  }
}

// ── 🤝 Customers: a village on the back of a giant sea turtle ────────
function turtle({ THREE, std, mesh }: Kit): Grand {
  const g = new THREE.Group()
  const skin = std('#7FA36A')
  const shell = mesh(new THREE.SphereGeometry(6.4, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2), std('#5E6B3A', { roughness: 0.9 }), 0, -0.6, 0)
  shell.scale.y = 0.55
  g.add(shell)
  g.add(mesh(new THREE.CylinderGeometry(6.5, 6.7, 0.5, 20), std('#C9B27A'), 0, -0.4, 0)) // shell rim
  // shell plates
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    const p = mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.2, 6), std('#4F5C2F'), Math.cos(a) * 3.8, 1.85, Math.sin(a) * 3.8)
    p.lookAt(Math.cos(a) * 12, -4, Math.sin(a) * 12)
    p.rotateX(Math.PI / 2)
    g.add(p)
  }
  // grass top + village
  const top = mesh(new THREE.SphereGeometry(4.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), std('#4DAA5A'), 0, 2.0, 0)
  top.scale.y = 0.3
  g.add(top)
  const cols = ['#F0855F', '#38BDF8', '#A78BFA', '#F5B83D']
  ;[[-1.6, -0.4], [1.5, -1.2], [0.2, 1.6], [1.9, 1.3]].forEach(([x, z], k) => {
    g.add(mesh(new THREE.BoxGeometry(1.3, 1.1, 1.3), std('#F4F1EA'), x, 2.9, z))
    const r = mesh(new THREE.ConeGeometry(1.05, 0.9, 4), std(cols[k]), x, 3.9, z)
    r.rotation.y = Math.PI / 4
    g.add(r)
  })
  // head + flippers
  const head = new THREE.Group()
  head.position.set(0, 0.2, 7.0)
  head.add(mesh(new THREE.SphereGeometry(1.4, 12, 9), skin, 0, 0, 0))
  const eye = std('#1B1E26')
  head.add(mesh(new THREE.SphereGeometry(0.2, 8, 6), eye, -0.6, 0.45, 1.1))
  head.add(mesh(new THREE.SphereGeometry(0.2, 8, 6), eye, 0.6, 0.45, 1.1))
  g.add(head)
  const flippers: T.Mesh[] = []
  for (const [x, z] of [[-5.6, 3.6], [5.6, 3.6], [-5.2, -4.0], [5.2, -4.0]]) {
    const f = mesh(new THREE.BoxGeometry(3.0, 0.3, 1.4), skin, x, -0.4, z)
    f.rotation.y = x < 0 ? 0.5 : -0.5
    g.add(f); flippers.push(f)
  }
  return {
    g, height: 10.5, replaceBase: true,
    update: (t) => {
      head.rotation.y = Math.sin(t * 0.5) * 0.25
      head.position.y = 0.2 + Math.sin(t * 0.8) * 0.15
      flippers.forEach((f, i) => { f.rotation.z = Math.sin(t * 1.4 + (i % 2) * Math.PI) * 0.3 })
      g.position.y = Math.sin(t * 0.7) * 0.2
    },
  }
}

// ── 💰 Cash In: a cream-and-gold mint with domes and a coin fountain ──
function mint({ THREE, std, mesh, gold }: Kit): Grand {
  const g = new THREE.Group()
  const cream = std('#F3E9D2')
  g.add(mesh(new THREE.BoxGeometry(6.2, 0.6, 4.8), std('#D9CBB0'), 0, 0.3, 0)) // steps
  g.add(mesh(new THREE.BoxGeometry(5.4, 3.4, 4.0), cream, 0, 2.3, -0.2))
  for (let k = 0; k < 6; k++) g.add(mesh(new THREE.CylinderGeometry(0.22, 0.25, 3.2, 10), cream, -2.3 + k * 0.92, 2.2, 2.1))
  g.add(mesh(new THREE.BoxGeometry(5.8, 0.5, 4.6), std('#E8DCC0'), 0, 4.15, 0))
  const ped = mesh(new THREE.CylinderGeometry(0.01, 2.9, 1.2, 3, 1), cream, 0, 4.95, 2.05)
  ped.rotation.set(Math.PI / 2, 0, Math.PI)
  ped.scale.set(1, 0.35, 1)
  g.add(ped)
  const em = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), new THREE.MeshStandardMaterial({ map: coinTexture(THREE, '#F5B83D') }))
  em.position.set(0, 4.75, 2.45)
  g.add(em)
  // domes
  g.add(mesh(new THREE.CylinderGeometry(1.8, 1.8, 1.0, 16), cream, 0, 4.9, -0.4))
  g.add(mesh(new THREE.SphereGeometry(1.8, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold, 0, 5.4, -0.4))
  g.add(mesh(new THREE.ConeGeometry(0.2, 1.0, 8), gold, 0, 7.6, -0.4))
  for (const x of [-2.4, 2.4]) g.add(mesh(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold, x, 4.4, -1.6))
  // coin fountain
  g.add(mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.4, 16), std('#BFC7CF'), 3.6, 0.5, 3.1))
  const spin = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 16), gold, 3.6, 1.6, 3.1)
  spin.rotation.x = Math.PI / 2
  g.add(spin)
  return { g, height: 12, update: (t) => { spin.rotation.z = t * 2; spin.position.y = 1.6 + Math.sin(t * 2) * 0.2 } }
}

// ── 🗄️ Vault: a stone keep on a sea cliff with a moored ship ─────────
function cliffKeep({ THREE, std, mesh, gold }: Kit): Grand {
  const g = new THREE.Group()
  const rock = std('#7C847D', { roughness: 0.95 })
  const rock2 = std('#666E68', { roughness: 0.95 })
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2
    g.add(mesh(new THREE.DodecahedronGeometry(2.0 + (k % 3) * 0.5, 0), k % 2 ? rock : rock2, Math.cos(a) * 2.2, 1.2 + (k % 2) * 0.6, Math.sin(a) * 2.2 - 0.6))
  }
  const steel = std('#59626F', { metalness: 0.5, roughness: 0.45 })
  g.add(mesh(new THREE.BoxGeometry(3.6, 3.4, 3.2), std('#9AA0A6'), 0, 4.6, -0.6))
  for (let k = 0; k < 5; k++) g.add(mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), std('#9AA0A6'), -1.6 + k * 0.8, 6.55, 0.95))
  const door = mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.25, 22), gold, 0, 4.4, 1.05)
  door.rotation.x = Math.PI / 2
  g.add(door)
  const wheel = mesh(new THREE.TorusGeometry(0.5, 0.08, 6, 18), steel, 0, 4.4, 1.25)
  g.add(wheel)
  // moored ship
  const ship = new THREE.Group()
  ship.add(mesh(new THREE.BoxGeometry(4.4, 1.0, 1.6), std('#7A4526'), 0, 0, 0))
  ship.add(mesh(new THREE.ConeGeometry(0.8, 1.4, 4), std('#7A4526'), 2.7, 0, 0).rotateZ(-Math.PI / 2))
  ship.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 4, 5), std('#5A3A22'), 0, 2.4, 0))
  const sail = mesh(new THREE.PlaneGeometry(1.8, 2.2), new THREE.MeshStandardMaterial({ color: '#F3E6C8', side: THREE.DoubleSide }), 0.15, 2.6, 0)
  sail.rotation.y = Math.PI / 2
  ship.add(sail)
  ship.position.set(5.4, 0.2, 4.2)
  ship.rotation.y = 0.6
  g.add(ship)
  return {
    g, height: 12.5,
    update: (t) => { wheel.rotation.z = t * 0.8; ship.rotation.z = Math.sin(t * 1.3) * 0.05; ship.position.y = 0.2 + Math.sin(t * 1.1) * 0.15 },
  }
}

// ── 🤖 AI Employees: a floating sky garden with a waterfall + crystal ─
function skyGarden({ THREE, std, mesh }: Kit): Grand {
  const g = new THREE.Group()
  const float = new THREE.Group()
  float.position.y = 6
  // rocky underside + grass top
  const under = mesh(new THREE.ConeGeometry(4.6, 6, 9), std('#7A5A3E', { roughness: 0.95 }), 0, -3, 0)
  under.rotation.x = Math.PI
  float.add(under)
  float.add(mesh(new THREE.CylinderGeometry(4.8, 4.6, 0.8, 14), std('#4DAA5A'), 0, 0.4, 0))
  // crystal + orbit rings
  const crystal = mesh(new THREE.OctahedronGeometry(1.1, 0), std('#5EEAD4', { emissive: '#2DD4BF', emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.2 }), 0, 3.2, 0)
  crystal.scale.y = 1.6
  float.add(crystal)
  const ringMat = new THREE.MeshStandardMaterial({ color: '#7DD3FC', emissive: '#38BDF8', emissiveIntensity: 0.8 })
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.07, 6, 48), ringMat)
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.05, 6, 48), ringMat)
  ring1.position.y = 3.2; ring2.position.y = 3.2
  float.add(ring1, ring2)
  // robot on the garden
  const robot = new THREE.Group()
  const teal = std('#2DD4BF')
  robot.add(mesh(new THREE.BoxGeometry(1.2, 1.3, 0.8), teal, 0, 1.45, 0))
  robot.add(mesh(new THREE.BoxGeometry(1.0, 0.75, 0.75), std('#E9ECF2'), 0, 2.5, 0))
  const eye = std('#38BDF8', { emissive: '#38BDF8', emissiveIntensity: 1.4 })
  robot.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), eye, -0.2, 2.55, 0.38))
  robot.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), eye, 0.2, 2.55, 0.38))
  robot.position.set(2.4, 0, 1.4)
  float.add(robot)
  // waterfall off the edge
  const fall = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 6.4, 1, 8),
    new THREE.MeshStandardMaterial({ color: '#BFE7FF', transparent: true, opacity: 0.65, emissive: '#7CC7F0', emissiveIntensity: 0.3, side: THREE.DoubleSide }),
  )
  fall.position.set(-1.2, -2.8, 4.55)
  float.add(fall)
  g.add(float)
  // cloud puffs under it
  const puff = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#E5EEF8', emissiveIntensity: 0.4, roughness: 1, flatShading: true })
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + (k % 2) * 0.6, 1), puff)
    p.position.set(Math.cos(a) * 3.4, 2.6, Math.sin(a) * 3.4)
    g.add(p)
  }
  g.add(mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.6, 12), std('#E8D39C'), 0, 0, 0))
  return {
    g, height: 17, replaceBase: true,
    update: (t) => {
      float.position.y = 6 + Math.sin(t * 0.8) * 0.45
      crystal.rotation.y = t * 0.9
      ring1.rotation.set(Math.PI / 2 + Math.sin(t) * 0.3, t * 0.7, 0)
      ring2.rotation.set(Math.PI / 2.5, -t * 0.5, Math.cos(t) * 0.3)
      robot.position.y = Math.abs(Math.sin(t * 2.2)) * 0.25
      ;(fall.material as T.MeshStandardMaterial).opacity = 0.55 + Math.sin(t * 6) * 0.1
    },
  }
}

// ── 🙋 Approvals: a ring of standing stones around a glowing obelisk ──
function glowStones({ THREE, std, mesh }: Kit): Grand {
  const g = new THREE.Group()
  const stone = std('#8A8F86', { roughness: 0.95 })
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2
    const s = mesh(new THREE.BoxGeometry(0.9, 2.4 + (k % 3) * 0.5, 0.6), stone, Math.cos(a) * 3.4, 1.3, Math.sin(a) * 3.4)
    s.rotation.y = -a
    s.rotation.z = (k % 2 ? 0.06 : -0.05)
    g.add(s)
  }
  const ob = mesh(new THREE.BoxGeometry(1.3, 6.0, 1.3), std('#5B6470', { roughness: 0.7 }), 0, 3.0, 0)
  g.add(ob)
  g.add(mesh(new THREE.ConeGeometry(0.95, 1.2, 4), std('#5B6470'), 0, 6.6, 0).rotateY(Math.PI / 4))
  const glow = new THREE.MeshStandardMaterial({ color: '#FFD08A', emissive: '#F0855F', emissiveIntensity: 1.0 })
  const bands: T.Mesh[] = []
  for (let k = 0; k < 4; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.14, 1.34), glow)
    b.position.y = 1.6 + k * 1.1
    g.add(b); bands.push(b)
  }
  // lagoon ring
  const lagoon = new THREE.Mesh(new THREE.RingGeometry(4.3, 5.6, 32), new THREE.MeshStandardMaterial({ color: '#3FD0C9', transparent: true, opacity: 0.55 }))
  lagoon.rotation.x = -Math.PI / 2
  lagoon.position.y = 0.05
  g.add(lagoon)
  return {
    g, height: 12,
    update: (t, _dt, alert) => {
      glow.emissiveIntensity = alert ? 1.4 + Math.sin(t * 5) * 0.8 : 0.5 + Math.sin(t * 1.5) * 0.2
    },
  }
}
