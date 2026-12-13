import type * as T from 'three'

// Floating-island pieces for the 3D Dashboard: grassy tops, jagged rocky
// undersides with hanging stalactites, lush round trees, waterfalls that pour
// off the edge, and soft cloud sprites. All procedural (no image files).

type Three = typeof import('three')

const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

export function makeTextures(THREE: Three) {
  const canvas = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, repeat = 1) => {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    draw(c.getContext('2d')!)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(repeat, repeat)
    return t
  }
  const r = rng(7)

  const grass = canvas(256, 256, (x) => {
    x.fillStyle = '#5BA845'; x.fillRect(0, 0, 256, 256)
    const greens = ['#6DBE4F', '#4E9A3C', '#7FCB5B', '#3F8A34', '#8FD268']
    for (let k = 0; k < 5000; k++) {
      x.strokeStyle = greens[k % greens.length]
      x.lineWidth = 1 + r()
      const px = r() * 256, py = r() * 256
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 3, py - 3 - r() * 5); x.stroke()
    }
  }, 3)

  const rock = canvas(256, 256, (x) => {
    x.fillStyle = '#857C70'; x.fillRect(0, 0, 256, 256)
    const tones = ['#9A9184', '#6F675C', '#A8A091', '#5E574E', '#7B6A58']
    for (let k = 0; k < 900; k++) {
      x.fillStyle = tones[k % tones.length]
      x.globalAlpha = 0.35 + r() * 0.4
      const px = r() * 256, py = r() * 256, s = 3 + r() * 14
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + s, py + r() * s); x.lineTo(px + r() * s, py + s); x.closePath(); x.fill()
    }
    x.globalAlpha = 0.5; x.strokeStyle = '#3E3832'
    for (let k = 0; k < 40; k++) {
      x.lineWidth = 1 + r() * 1.5
      let px = r() * 256, py = r() * 256
      x.beginPath(); x.moveTo(px, py)
      for (let j = 0; j < 5; j++) { px += (r() - 0.5) * 30; py += r() * 25; x.lineTo(px, py) }
      x.stroke()
    }
    x.globalAlpha = 1
  }, 2)

  const dirt = canvas(128, 64, (x) => {
    x.fillStyle = '#6E4F35'; x.fillRect(0, 0, 128, 64)
    for (let k = 0; k < 600; k++) {
      x.fillStyle = k % 2 ? '#5A3F2A' : '#86634A'
      x.fillRect(r() * 128, r() * 64, 2, 2)
    }
    // grass overhang along the top edge
    for (let k = 0; k < 220; k++) {
      x.strokeStyle = k % 2 ? '#5BA845' : '#3F8A34'
      const px = r() * 128
      x.beginPath(); x.moveTo(px, 0); x.lineTo(px + (r() - 0.5) * 3, 6 + r() * 10); x.stroke()
    }
  }, 4)

  const water = canvas(64, 256, (x) => {
    const g = x.createLinearGradient(0, 0, 64, 0)
    g.addColorStop(0, 'rgba(200,235,255,0)'); g.addColorStop(0.15, 'rgba(220,242,255,.85)')
    g.addColorStop(0.5, 'rgba(255,255,255,.95)'); g.addColorStop(0.85, 'rgba(220,242,255,.85)'); g.addColorStop(1, 'rgba(200,235,255,0)')
    x.fillStyle = g; x.fillRect(0, 0, 64, 256)
    for (let k = 0; k < 140; k++) {
      x.strokeStyle = `rgba(150,205,240,${0.25 + r() * 0.35})`
      x.lineWidth = 1 + r() * 2
      const px = 8 + r() * 48, py = r() * 256
      x.beginPath(); x.moveTo(px, py); x.lineTo(px, py + 20 + r() * 40); x.stroke()
    }
  })
  water.repeat.set(1, 2)

  const cloud = canvas(256, 256, (x) => {
    for (let k = 0; k < 14; k++) {
      const cx = 60 + r() * 136, cy = 90 + r() * 80, rad = 40 + r() * 55
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad)
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.55, 'rgba(250,252,255,.6)'); g.addColorStop(1, 'rgba(240,246,255,0)')
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fill()
    }
  })
  cloud.wrapS = cloud.wrapT = THREE.ClampToEdgeWrapping
  cloud.repeat.set(1, 1)

  return { grass, rock, dirt, water, cloud }
}

export type Tex = ReturnType<typeof makeTextures>

// A lush round tree (several soft canopy blobs).
export function lushTree(THREE: Three, s = 1, seed = 1, shadows = true) {
  const r = rng(seed * 31 + 5)
  const g = new THREE.Group()
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.32 * s, 2.6 * s, 7), new THREE.MeshStandardMaterial({ color: '#6B4A30', roughness: 0.9 }))
  trunk.position.y = 1.3 * s
  trunk.castShadow = shadows
  g.add(trunk)
  const greens = ['#3F8F3A', '#4FA443', '#367F33', '#5DB24C']
  for (let k = 0; k < 5; k++) {
    const b = new THREE.Mesh(
      new THREE.IcosahedronGeometry((0.9 + r() * 0.6) * s, 2),
      new THREE.MeshStandardMaterial({ color: greens[k % 4], roughness: 0.85 }),
    )
    b.position.set((r() - 0.5) * 1.6 * s, (2.6 + r() * 1.3) * s, (r() - 0.5) * 1.6 * s)
    b.castShadow = shadows
    g.add(b)
  }
  return g
}

// The floating base: grass top, dirt rim, jagged rock underside, stalactites,
// grass tufts and a few lush trees around the edge. Top surface sits at y=0.6.
export function floatBase(
  THREE: Three,
  tex: Tex,
  R: number,
  seed: number,
  opts: { shadows: boolean; tufts: number; trees: number; waterfall: boolean; fallLen?: number },
) {
  const r = rng(seed * 97 + 13)
  const g = new THREE.Group()
  const grassMat = new THREE.MeshStandardMaterial({ map: tex.grass, roughness: 0.95 })
  const rockMat = new THREE.MeshStandardMaterial({ map: tex.rock, roughness: 0.95, flatShading: true })
  const dirtMat = new THREE.MeshStandardMaterial({ map: tex.dirt, roughness: 1 })

  // top slab (side = dirt with grass overhang, top = grass)
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.97, 1.2, 28), [dirtMat, grassMat, rockMat])
  top.receiveShadow = opts.shadows
  top.castShadow = opts.shadows
  g.add(top)

  // jagged underside
  const depth = R * (1.3 + r() * 0.5)
  const under = new THREE.ConeGeometry(R * 0.98, depth, 18, 6)
  under.rotateX(Math.PI)
  const p = under.attributes.position as T.BufferAttribute
  for (let k = 0; k < p.count; k++) {
    const y = p.getY(k)
    const t = (depth / 2 - y) / depth // 0 at the top ring, 1 at the tip
    if (t < 0.02) continue
    const n = 1 + (r() - 0.5) * 0.45 * Math.min(1, t * 2)
    p.setX(k, p.getX(k) * n)
    p.setZ(k, p.getZ(k) * n)
    p.setY(k, y + (r() - 0.5) * depth * 0.08)
  }
  under.computeVertexNormals()
  const underMesh = new THREE.Mesh(under, rockMat)
  underMesh.position.y = -0.6 - depth / 2 + 0.05
  underMesh.castShadow = opts.shadows
  g.add(underMesh)

  // stalactites hanging from the rim
  for (let k = 0; k < 6; k++) {
    const a = r() * Math.PI * 2
    const len = 1.5 + r() * 4
    const st = new THREE.Mesh(new THREE.ConeGeometry(0.4 + r() * 0.6, len, 6), rockMat)
    st.rotation.x = Math.PI
    st.position.set(Math.cos(a) * R * (0.55 + r() * 0.3), -0.8 - len / 2 - r() * depth * 0.3, Math.sin(a) * R * (0.55 + r() * 0.3))
    g.add(st)
  }
  // a few hanging roots/vines
  const vine = new THREE.MeshStandardMaterial({ color: '#3E7A33', roughness: 1 })
  for (let k = 0; k < 8; k++) {
    const a = r() * Math.PI * 2
    const len = 1 + r() * 2.5
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.02, len, 4), vine)
    v.position.set(Math.cos(a) * R * 0.98, -0.6 - len / 2, Math.sin(a) * R * 0.98)
    g.add(v)
  }

  // grass tufts (instanced)
  if (opts.tufts > 0) {
    const tuftGeo = new THREE.ConeGeometry(0.13, 0.55, 4)
    tuftGeo.translate(0, 0.27, 0)
    const tuftMat = new THREE.MeshStandardMaterial({ color: '#5FB24A', roughness: 1 })
    const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, opts.tufts)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const col = new THREE.Color()
    for (let k = 0; k < opts.tufts; k++) {
      const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * R * 0.95
      const s = 0.7 + r() * 0.9
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.4, r() * 3, (r() - 0.5) * 0.4))
      m.compose(new THREE.Vector3(Math.cos(a) * rr, 0.6, Math.sin(a) * rr), q, new THREE.Vector3(s, s, s))
      tufts.setMatrixAt(k, m)
      tufts.setColorAt(k, col.set(['#5FB24A', '#4E9E3E', '#74C258', '#3F8A34'][k % 4]))
    }
    g.add(tufts)
  }

  // lush trees near the rim
  for (let k = 0; k < opts.trees; k++) {
    const a = (k / Math.max(1, opts.trees)) * Math.PI * 2 + r() * 0.8 + 2.2
    const tr = lushTree(THREE, 0.8 + r() * 0.5, seed * 10 + k, opts.shadows)
    tr.position.set(Math.cos(a) * R * 0.8, 0.6, Math.sin(a) * R * 0.8)
    g.add(tr)
  }

  // waterfall pouring off the edge into the clouds
  let fall: T.Mesh | undefined
  if (opts.waterfall) {
    const a = r() * Math.PI * 2
    const len = opts.fallLen ?? 30
    fall = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, len, 1, 1),
      new THREE.MeshBasicMaterial({ map: tex.water, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true }),
    )
    fall.position.set(Math.cos(a) * (R + 0.15), 0.4 - len / 2, Math.sin(a) * (R + 0.15))
    fall.rotation.y = -a + Math.PI / 2
    g.add(fall)
    // a little stream on top leading to the edge
    const stream = new THREE.Mesh(new THREE.PlaneGeometry(1.4, R * 0.5), new THREE.MeshStandardMaterial({ color: '#7FD0F5', roughness: 0.1, metalness: 0.1 }))
    stream.rotation.x = -Math.PI / 2
    stream.rotation.z = -a + Math.PI / 2
    stream.position.set(Math.cos(a) * R * 0.76, 0.62, Math.sin(a) * R * 0.76)
    g.add(stream)
  }
  return { g, fall }
}
