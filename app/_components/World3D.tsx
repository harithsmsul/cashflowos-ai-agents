'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type * as T from 'three'

// A live 3D world for the Dashboard: floating islands above a wavy sea, one per
// department (each with its own landmark + live number), an original sailing
// ship circling between them, drifting clouds and far-off mountains.
// Drag to look around (desktop); tap/click an island or its label to open it.

export type Dept = {
  key: string
  name: string
  emoji: string
  stat: string
  href: string
  color: string
  alert?: boolean
}

export default function World3D({ depts, title, caption }: { depts: Dept[]; title: string; caption: string }) {
  const mountRef = useRef<HTMLDivElement>(null)
  const labelRefs = useRef<(HTMLAnchorElement | null)[]>([])
  const router = useRouter()
  const [failed, setFailed] = useState(false)
  // 'look' = orbit camera, 'walk' = the skipper walks/jumps/flies, 'sail' = you steer the ship
  const [mode, setModeState] = useState<'look' | 'walk' | 'sail'>('look')
  const [flying, setFlying] = useState(false)
  const [near, setNear] = useState<number | null>(null)
  const modeRef = useRef<'look' | 'walk' | 'sail'>('look')
  const flyRef = useRef(false)
  const nearRef = useRef<number | null>(null)
  const keysRef = useRef<Set<string>>(new Set())
  const bubbleRef = useRef<HTMLDivElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  // "Ikuzo!" full screen + zoom in/out
  const [full, setFull] = useState(false)
  const fullRef = useRef(false)
  const chaseRef = useRef(1) // zoom for the walk/sail chase camera
  const zoomFn = useRef<(f: number) => void>(() => {})
  const goFull = (on: boolean) => {
    fullRef.current = on
    setFull(on)
    const el = sectionRef.current
    if (on) el?.requestFullscreen?.().catch(() => { /* CSS full screen still works */ })
    else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
  }
  const walking = mode === 'walk'
  const sailing = mode === 'sail'
  const setMode = (m: 'look' | 'walk' | 'sail') => {
    modeRef.current = m
    setModeState(m)
    keysRef.current.clear()
    if (m !== 'walk') { nearRef.current = null; setNear(null); flyRef.current = false; setFlying(false) }
  }
  const toggleWalk = (on: boolean) => setMode(on ? 'walk' : 'look')
  const toggleFly = () => { flyRef.current = !flyRef.current; setFlying(flyRef.current) }
  const deptKey = depts.map((d) => d.key).join(',')

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    let disposed = false
    let cleanup = () => {}

    ;(async () => {
      const THREE = await import('three')
      const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js')
      const { makeCrew, animateCrew } = await import('./crew')
      const { buildGrand } = await import('./landmarks')
      const { makeTextures, floatBase, lushTree } = await import('./floating')
      if (disposed) return

      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const coarse = window.matchMedia('(pointer: coarse)').matches
      const small = mount.clientWidth < 700

      let renderer: T.WebGLRenderer
      try {
        renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: false, powerPreference: 'high-performance' })
      } catch {
        setFailed(true)
        return
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.05
      renderer.shadowMap.enabled = !small
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
      renderer.domElement.className = 'world-canvas'
      mount.appendChild(renderer.domElement)

      const scene = new THREE.Scene()
      scene.fog = new THREE.Fog('#DCEEFF', 230, 560)
      const camera = new THREE.PerspectiveCamera(small ? 55 : 42, 1, 0.5, 900)
      camera.position.set(0, small ? 34 : 24, small ? 100 : 90)

      // ── Sky dome (gradient) ─────────────────────────────────────
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(500, 32, 16),
        new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
          uniforms: {
            top: { value: new THREE.Color('#2F78D0') },
            mid: { value: new THREE.Color('#84C0F2') },
            low: { value: new THREE.Color('#EEF7FF') },
          },
          vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP;
            void main(){ float h = clamp(vP.y*0.8+0.2,0.0,1.0);
              vec3 c = mix(low, mid, smoothstep(0.0,0.18,h)); c = mix(c, top, smoothstep(0.18,0.75,h));
              gl_FragColor = vec4(c,1.0); }`,
        }),
      )
      scene.add(sky)

      // ── Lights ──────────────────────────────────────────────────
      // Sky reflections on everything (water, gold, stone)
      const pmrem = new THREE.PMREMGenerator(renderer)
      const envScene = new THREE.Scene()
      envScene.add(sky.clone())
      const envTex = pmrem.fromScene(envScene, 0.04).texture
      scene.environment = envTex
      scene.add(new THREE.HemisphereLight('#D6ECFF', '#7FA77A', 0.85))
      const sun = new THREE.DirectionalLight('#FFE7BF', 2.7)
      sun.position.set(70, 95, 45)
      sun.castShadow = !small
      sun.shadow.mapSize.set(2048, 2048)
      Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 260 })
      scene.add(sun)

      // Helpers
      const std = (color: string, extra: Partial<T.MeshStandardMaterialParameters> = {}) =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...extra })
      const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => {
        const o = new THREE.Mesh(g, m)
        o.position.set(x, y, z)
        o.castShadow = !small
        o.receiveShadow = !small
        return o
      }

      // ── Textures for the floating islands ──────────────────────
      const tex = makeTextures(THREE)
      // ── Wavy 3D ocean far below the islands ─────────────────────
      const OY = -40
      const seg = small ? 80 : 150
      const oceanGeo = new THREE.PlaneGeometry(560, 560, seg, seg)
      oceanGeo.rotateX(-Math.PI / 2)
      const oceanPos = oceanGeo.attributes.position as T.BufferAttribute
      const oceanCol = new Float32Array(oceanPos.count * 3)
      oceanGeo.setAttribute('color', new THREE.BufferAttribute(oceanCol, 3))
      const ocean = new THREE.Mesh(
        oceanGeo,
        new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.15, envMapIntensity: 1.3, flatShading: true }),
      )
      ocean.position.y = OY
      ocean.receiveShadow = !small
      scene.add(ocean)
      const wave = (x: number, z: number, t: number) =>
        Math.sin(x * 0.045 + t * 0.9) * 1.9 + Math.cos(z * 0.05 + t * 0.75) * 1.6 +
        Math.sin((x * 0.7 + z) * 0.11 + t * 1.6) * 0.7 + Math.cos((x - z * 0.6) * 0.19 + t * 2.2) * 0.3
      const deepC = new THREE.Color('#0A4C86'), shallowC = new THREE.Color('#2AA6DB'), crestC = new THREE.Color('#EAF7FF')
      const tmpC = new THREE.Color()
      const updateOcean = (t: number) => {
        for (let k = 0; k < oceanPos.count; k++) {
          const y = wave(oceanPos.getX(k), oceanPos.getZ(k), t)
          oceanPos.setY(k, y)
          const h = (y + 4.5) / 9
          tmpC.copy(deepC).lerp(shallowC, Math.min(1, h * 1.25))
          if (h > 0.74) tmpC.lerp(crestC, Math.min(1, (h - 0.74) / 0.26) * 0.9)
          oceanCol[k * 3] = tmpC.r; oceanCol[k * 3 + 1] = tmpC.g; oceanCol[k * 3 + 2] = tmpC.b
        }
        oceanPos.needsUpdate = true
        oceanGeo.attributes.color.needsUpdate = true
        oceanGeo.computeVertexNormals()
      }
      updateOcean(0)

      // Sun glow in the sky
      const glowTex = (() => {
        const c = document.createElement('canvas')
        c.width = c.height = 128
        const x = c.getContext('2d')!
        const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64)
        gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.18, 'rgba(255,240,200,.85)')
        gr.addColorStop(0.45, 'rgba(255,225,170,.25)'); gr.addColorStop(1, 'rgba(255,220,160,0)')
        x.fillStyle = gr; x.fillRect(0, 0, 128, 128)
        return new THREE.CanvasTexture(c)
      })()
      const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, fog: false, depthWrite: false, transparent: true }))
      // put the sun where the camera can see it: low over the sea, behind the far islands
      const sunDir = new THREE.Vector3(-0.55, 0.1, -0.83).normalize()
      sunGlow.position.copy(sunDir).multiplyScalar(420)
      sunGlow.scale.setScalar(170)
      scene.add(sunGlow)
      // the sun itself: a bright disc with slowly turning rays
      const sunDisc = new THREE.Mesh(
        new THREE.CircleGeometry(17, 48),
        new THREE.MeshBasicMaterial({ color: '#FFF4C2', fog: false, depthWrite: false, transparent: true }),
      )
      sunDisc.position.copy(sunDir).multiplyScalar(410)
      sunDisc.lookAt(0, 0, 0)
      scene.add(sunDisc)
      const rayTex = (() => {
        const c = document.createElement('canvas')
        c.width = c.height = 256
        const x = c.getContext('2d')!
        x.translate(128, 128)
        for (let k = 0; k < 16; k++) {
          x.rotate((Math.PI * 2) / 16)
          const gr = x.createLinearGradient(0, 0, 0, -128)
          gr.addColorStop(0, 'rgba(255,236,170,.75)'); gr.addColorStop(1, 'rgba(255,236,170,0)')
          x.fillStyle = gr
          x.beginPath(); x.moveTo(-7, 0); x.lineTo(0, k % 2 ? -100 : -128); x.lineTo(7, 0); x.closePath(); x.fill()
        }
        return new THREE.CanvasTexture(c)
      })()
      const sunRays = new THREE.Mesh(
        new THREE.PlaneGeometry(110, 110),
        new THREE.MeshBasicMaterial({ map: rayTex, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }),
      )
      sunRays.position.copy(sunDir).multiplyScalar(412)
      sunRays.lookAt(0, 0, 0)
      scene.add(sunRays)
      sun.position.copy(sunDir).multiplyScalar(140).setY(95) // light comes from the visible sun

      // ── Birds: a few seagulls gliding and flapping around the islands ──
      const birdMat = new THREE.MeshStandardMaterial({ color: '#F7F7F2', side: THREE.DoubleSide, roughness: 0.8 })
      const tipMat = new THREE.MeshStandardMaterial({ color: '#3A3F48', side: THREE.DoubleSide })
      const wingGeo = new THREE.BufferGeometry()
      wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, 0, 0, 0.45, 2.2, 0, 0.1], 3))
      wingGeo.computeVertexNormals()
      const tipGeo = new THREE.BufferGeometry()
      tipGeo.setAttribute('position', new THREE.Float32BufferAttribute([1.6, 0.01, -0.02, 1.6, 0.01, 0.25, 2.2, 0.01, 0.1], 3))
      tipGeo.computeVertexNormals()
      const birds: { g: T.Group; wl: T.Object3D; wr: T.Object3D; r: number; y: number; sp: number; ph: number; dir: number }[] = []
      for (let k = 0; k < (small ? 7 : 14); k++) {
        const g = new THREE.Group()
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.9, 3, 6), birdMat)
        body.rotation.x = Math.PI / 2
        g.add(body)
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), birdMat)
        head.position.z = 0.65
        g.add(head)
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 4), std('#F5B83D'))
        beak.rotation.x = Math.PI / 2; beak.position.z = 0.9
        g.add(beak)
        const mkWing = (s: number) => {
          const w = new THREE.Group()
          w.add(new THREE.Mesh(wingGeo, birdMat), new THREE.Mesh(tipGeo, tipMat))
          w.scale.x = s
          g.add(w)
          return w
        }
        const wl = mkWing(1), wr = mkWing(-1)
        g.scale.setScalar(small ? 1.3 : 1.1)
        scene.add(g)
        birds.push({ g, wl, wr, r: 30 + Math.random() * 55, y: 8 + Math.random() * 26, sp: 0.12 + Math.random() * 0.1, ph: Math.random() * 7, dir: k % 3 === 0 ? -1 : 1 })
      }

      // ── Flying fish: schools leaping out of the waves ──────────────
      const fishCols = ['#F08A24', '#38BDF8', '#FACC15', '#A78BFA', '#F472B6', '#5EEAD4', '#FB7185', '#60A5FA']
      const fishBody = new THREE.SphereGeometry(0.5, 10, 8)
      const fishTail = new THREE.ConeGeometry(0.42, 0.7, 4)
      fishTail.rotateX(-Math.PI / 2)
      const finGeo = new THREE.BufferGeometry()
      finGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, 0, 0, -0.3, 1.3, 0, -0.55], 3))
      finGeo.computeVertexNormals()
      const finMat = new THREE.MeshStandardMaterial({ color: '#E0F2FE', side: THREE.DoubleSide, transparent: true, opacity: 0.85, roughness: 0.4 })
      const eyeMatF = new THREE.MeshBasicMaterial({ color: '#111318' })
      type Fish = { g: T.Group; fl: T.Object3D; fr: T.Object3D; sp: T.Sprite; a: T.Vector3; b: T.Vector3; t0: number; dur: number; h: number }
      const fishes: Fish[] = []
      const launch = (f: Fish, now: number, near?: T.Vector3) => {
        const ang = Math.random() * Math.PI * 2
        const r = 18 + Math.random() * 130
        if (near && Math.random() < 0.7) f.a.set(near.x + (Math.random() - 0.5) * 14, 0, near.z + (Math.random() - 0.5) * 14) // schools leap together
        else f.a.set(Math.cos(ang) * r, 0, Math.sin(ang) * r)
        const d = Math.random() * Math.PI * 2, len = 9 + Math.random() * 12
        f.b.set(f.a.x + Math.cos(d) * len, 0, f.a.z + Math.sin(d) * len)
        f.t0 = now + Math.random() * 2.5
        f.dur = 1.1 + Math.random() * 0.9
        f.h = 3 + Math.random() * 7
      }
      for (let k = 0; k < (small ? 16 : 40); k++) {
        const g = new THREE.Group()
        g.rotation.order = 'YXZ'
        const mat = new THREE.MeshStandardMaterial({ color: fishCols[k % fishCols.length], roughness: 0.35, metalness: 0.25 })
        const body = new THREE.Mesh(fishBody, mat)
        body.scale.set(0.5, 0.55, 1.3)
        g.add(body)
        const tail = new THREE.Mesh(fishTail, mat)
        tail.position.z = -0.85
        tail.scale.set(1, 0.25, 1)
        g.add(tail)
        for (const sx of [1, -1]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), eyeMatF)
          eye.position.set(0.2 * sx, 0.1, 0.45)
          g.add(eye)
        }
        const mkFin = (sx: number) => {
          const fin = new THREE.Group()
          const m = new THREE.Mesh(finGeo, finMat)
          m.scale.x = sx
          fin.add(m)
          fin.position.set(0.15 * sx, 0.05, 0.2)
          g.add(fin)
          return fin
        }
        const fl = mkFin(1), fr = mkFin(-1)
        g.scale.setScalar(small ? 2.2 : 1.9)
        g.visible = false
        scene.add(g)
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.cloud, transparent: true, depthWrite: false, opacity: 0 }))
        sp.scale.setScalar(4)
        scene.add(sp)
        const fsh: Fish = { g, fl, fr, sp, a: new THREE.Vector3(), b: new THREE.Vector3(), t0: 0, dur: 1, h: 5 }
        launch(fsh, Math.random() * 3, fishes.length ? fishes[fishes.length - 1].a : undefined)
        fishes.push(fsh)
      }

      // ── The giant sea elephant (original design) ───────────────────
      // An ancient, gentle giant wading through the sea with a little grove
      // growing on its back. It is tall enough for its back to reach the
      // islands, and it strolls along the far side of the sea so it never
      // blocks your view.
      const elephant = (() => {
        const root = new THREE.Group()
        const skin = std('#7E8796', { roughness: 0.92 })
        const skinDark = std('#646D7B', { roughness: 0.95 })
        const ivory = std('#EFE6D2', { roughness: 0.5 })
        const body = mesh(new THREE.SphereGeometry(1, 28, 18), skin, 0, 6.2, 0)
        body.scale.set(5.2, 3.4, 3.6)
        root.add(body)
        // barnacles & moss patches from years at sea
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2
          const b = mesh(new THREE.SphereGeometry(0.28 + (k % 3) * 0.1, 6, 5), k % 2 ? std('#C9C2B0') : std('#4E7A45'), Math.cos(a) * 4.4, 5.2 + (k % 4) * 0.7, Math.sin(a) * 3.0)
          root.add(b)
        }
        const legs: T.Group[] = []
        for (const [lx, lz] of [[3, 1.8], [3, -1.8], [-3, 1.8], [-3, -1.8]]) {
          const pivot = new THREE.Group()
          pivot.position.set(lx, 5, lz)
          const leg = mesh(new THREE.CylinderGeometry(1.0, 1.15, 5, 14), skin, 0, -2.5, 0)
          pivot.add(leg)
          pivot.add(mesh(new THREE.CylinderGeometry(1.25, 1.3, 0.6, 14), skinDark, 0, -4.8, 0))
          root.add(pivot)
          legs.push(pivot)
        }
        const headG = new THREE.Group()
        headG.position.set(5.4, 7.6, 0)
        root.add(headG)
        const head = mesh(new THREE.SphereGeometry(2.3, 22, 16), skin, 0.3, 0, 0)
        head.scale.set(1, 1.05, 1)
        headG.add(head)
        // forehead bumps
        headG.add(mesh(new THREE.SphereGeometry(1.2, 14, 10), skin, 0.9, 1.4, 0.7), mesh(new THREE.SphereGeometry(1.2, 14, 10), skin, 0.9, 1.4, -0.7))
        for (const sz of [1, -1]) {
          headG.add(mesh(new THREE.SphereGeometry(0.22, 10, 8), std('#1B1E26'), 1.9, 0.6, 1.25 * sz))
          headG.add(mesh(new THREE.SphereGeometry(0.07, 6, 5), std('#FFFFFF'), 2.07, 0.68, 1.28 * sz))
          const tusk = mesh(new THREE.ConeGeometry(0.3, 3.2, 12), ivory, 2.6, -1.1, 0.9 * sz)
          tusk.rotation.z = -Math.PI / 2 + 0.45
          tusk.rotation.x = 0.15 * sz
          headG.add(tusk)
        }
        // big ears that flap
        const ears: T.Group[] = []
        for (const sz of [1, -1]) {
          const pivot = new THREE.Group()
          pivot.position.set(-0.4, 0.4, 1.9 * sz)
          const ear = new THREE.Mesh(new THREE.CircleGeometry(2.7, 28), new THREE.MeshStandardMaterial({ color: '#8C93A3', side: THREE.DoubleSide, roughness: 0.9, flatShading: true }))
          ear.scale.set(0.85, 1.15, 1)
          ear.position.set(-1.6, -0.3, 0.05 * sz)
          pivot.add(ear)
          const inner = new THREE.Mesh(new THREE.CircleGeometry(2.0, 24), new THREE.MeshStandardMaterial({ color: '#C79A9A', side: THREE.DoubleSide, roughness: 0.9 }))
          inner.scale.set(0.8, 1.1, 1)
          inner.position.set(-1.5, -0.3, 0.12 * sz)
          pivot.add(inner)
          headG.add(pivot)
          ears.push(pivot)
        }
        // trunk: a chain of segments that sways and curls
        const trunk: T.Group[] = []
        let parent: T.Object3D = headG
        const segs = 9
        for (let k = 0; k < segs; k++) {
          const sg = new THREE.Group()
          const len = 0.95
          if (k === 0) sg.position.set(2.3, -0.6, 0)
          else sg.position.y = -len
          const rad = 0.78 - k * 0.055
          sg.add(mesh(new THREE.CylinderGeometry(rad, rad - 0.05, len + 0.08, 12), k % 2 ? skin : skinDark, 0, -len / 2, 0))
          parent.add(sg)
          trunk.push(sg)
          parent = sg
        }
        // tail with a tuft
        const tail = mesh(new THREE.CylinderGeometry(0.12, 0.2, 3, 6), skin, -5.4, 5.6, 0)
        tail.rotation.z = -0.5
        root.add(tail)
        root.add(mesh(new THREE.SphereGeometry(0.4, 8, 6), std('#3A3F48'), -6.1, 4.3, 0))
        // the grove on its back: mossy cap, trees and a little hut
        const cap = mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#4DAA5A'), -0.4, 9.0, 0)
        cap.scale.set(3.9, 0.9, 2.7)
        root.add(cap)
        ;[[-2.2, 0.8], [0.6, -1.2], [1.8, 0.9], [-0.8, -0.2], [-2.6, -1.1]].forEach(([x, z], k) => {
          const tr = lushTree(THREE, 0.32 + (k % 2) * 0.08, 300 + k, false)
          tr.position.set(x, 9.4, z)
          root.add(tr)
        })
        const hut = new THREE.Group()
        hut.add(mesh(new THREE.BoxGeometry(1.0, 0.8, 0.9), std('#C9A36B'), 0, 0.4, 0))
        const roof = mesh(new THREE.ConeGeometry(0.85, 0.7, 4), std('#B3412F'), 0, 1.15, 0)
        roof.rotation.y = Math.PI / 4
        hut.add(roof)
        hut.position.set(0.9, 9.6, 0.1)
        root.add(hut)
        const S = small ? 6.2 : 7
        root.scale.setScalar(S)
        root.traverse((o) => { (o as T.Mesh).castShadow = false })
        scene.add(root)
        return { root, legs, ears, trunk, headG, S }
      })()
      const elState = { ang: Math.PI, face: 0, phase: 0, reactAt: -99, r: 112 }

      // Floating light motes drifting between the islands
      const SPK = small ? 120 : 260
      const spkPos = new Float32Array(SPK * 3)
      const spkGeo = new THREE.BufferGeometry()
      spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3))
      const spkMat = new THREE.PointsMaterial({ color: '#FFF6D6', size: 0.35, transparent: true, opacity: 0.9, depthWrite: false })
      const sparkle = new THREE.Points(spkGeo, spkMat)
      const respawn = (k: number) => {
        const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 70
        spkPos[k * 3] = Math.cos(a) * r; spkPos[k * 3 + 2] = Math.sin(a) * r
        spkPos[k * 3 + 1] = -6 + Math.random() * 22
      }
      for (let k = 0; k < SPK; k++) respawn(k)
      scene.add(sparkle)

      // ── Sea of clouds below + drifting clouds ───────────────────
      const clouds = new THREE.Group()
      const cloudMat = (o: number) => new THREE.SpriteMaterial({ map: tex.cloud, transparent: true, depthWrite: false, opacity: o, fog: true })
      const CS = small ? 6 : 14
      for (let k = 0; k < CS; k++) {
        const a = Math.random() * Math.PI * 2, r = 150 + Math.random() * 120
        const sp = new THREE.Sprite(cloudMat(0.45))
        sp.position.set(Math.cos(a) * r, OY + 10 + Math.random() * 14, Math.sin(a) * r)
        sp.scale.setScalar(26 + Math.random() * 24)
        scene.add(sp)
      }
      for (let k = 0; k < (small ? 6 : 12); k++) {
        // keep drifting clouds out beyond the ring so they never hide an island
        const a = Math.random() * Math.PI * 2, r = 130 + Math.random() * 90
        const sp = new THREE.Sprite(cloudMat(0.8))
        sp.position.set(Math.cos(a) * r, 10 + Math.random() * 30, Math.sin(a) * r)
        sp.scale.setScalar(18 + Math.random() * 26)
        clouds.add(sp)
      }
      scene.add(clouds)
      // distant floating islands on the horizon
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2 + 0.4
        const r = 150 + (k % 3) * 35
        const fy = 4 + ((k * 13) % 26)
        const far = floatBase(THREE, tex, 6 + (k % 4) * 3, 200 + k, { shadows: false, tufts: 0, trees: 2 + (k % 2), waterfall: k % 3 === 0, fallLen: fy + 0.4 - OY })
        far.g.position.set(Math.cos(a) * r, fy, Math.sin(a) * r)
        scene.add(far.g)
      }

      // ── Islands, one per department ─────────────────────────────
      const n = depts.length
      const updates: ((t: number, dt: number) => void)[] = []
      // big height differences: the ring rises and falls like a spiral stair
      const H = depts.map((_, i) => Math.round(Math.sin((i / n) * Math.PI * 2 + 0.6) * 130) / 10)
      const falls: T.Mesh[] = []
      const islandsGroup = new THREE.Group()
      scene.add(islandsGroup)
      const islands: { ground?: number; crew?: import('./crew').CrewMember; crewBase?: T.Vector3; group: T.Group; anchor: T.Vector3; spin?: T.Object3D; flag: T.Mesh; pulse?: T.Mesh; beam?: T.Object3D; bob?: T.Object3D; swing?: T.Object3D }[] = []
      const sand = std('#E8D39C')
      const grass = std('#4DAA5A')
      const grass2 = std('#3E9150')
      const trunk = std('#8A5A33')
      const leaf = std('#2F8F46')
      const wood = std('#8B5A2B')
      const gold = std('#F5B83D', { metalness: 0.6, roughness: 0.35, emissive: '#7A5200', emissiveIntensity: 0.25 })
      const white = std('#F4F1EA')

      const palm = (x: number, z: number, h = 4.2) => {
        const g = new THREE.Group()
        const t = mesh(new THREE.CylinderGeometry(0.18, 0.28, h, 6), trunk, 0, h / 2, 0)
        t.rotation.z = 0.12
        g.add(t)
        for (let k = 0; k < 5; k++) {
          const l = mesh(new THREE.ConeGeometry(0.5, 2.8, 4), leaf, 0, h, 0)
          l.rotation.set(Math.PI / 2.4, (k / 5) * Math.PI * 2, 0)
          l.translateY(1.2)
          g.add(l)
        }
        g.position.set(x, 0.9, z)
        return g
      }

      const landmark = (key: string, color: string) => {
        const g = new THREE.Group()
        const out: { spin?: T.Object3D; pulse?: T.Mesh; beam?: T.Object3D; bob?: T.Object3D; swing?: T.Object3D } = {}
        switch (key) {
          case 'cash_in': { // stack of gold coins, slowly spinning
            const s = new THREE.Group()
            for (let k = 0; k < 4; k++) s.add(mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.42, 16), gold, (k % 2) * 0.15, k * 0.46, 0))
            const big = mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.35, 20), gold, 0, 3.2, 0)
            big.rotation.x = Math.PI / 2
            s.add(big)
            g.add(s); out.spin = big
            break
          }
          case 'cash_out': { // treasure chest, lid ajar
            g.add(mesh(new THREE.BoxGeometry(2.6, 1.4, 1.7), std('#8E2F3A'), 0, 0.7, 0))
            const lid = mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.6, 10, 1, false, 0, Math.PI), std('#A0414B'), 0, 1.4, 0)
            lid.rotation.z = Math.PI / 2; lid.rotation.y = 0; lid.rotation.x = -0.35
            g.add(lid)
            g.add(mesh(new THREE.BoxGeometry(2.7, 0.2, 1.8), gold, 0, 1.0, 0))
            for (let k = 0; k < 5; k++) g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10), gold, -1.6 + k * 0.5, 0.06, 1.3 + (k % 2) * 0.3))
            out.swing = lid
            break
          }
          case 'lead': { // lighthouse with rotating beam
            const red = std('#E0463E')
            g.add(mesh(new THREE.CylinderGeometry(0.75, 1.15, 5.2, 10), white, 0, 2.6, 0))
            g.add(mesh(new THREE.CylinderGeometry(0.98, 1.05, 0.7, 10), red, 0, 1.4, 0))
            g.add(mesh(new THREE.CylinderGeometry(0.85, 0.9, 0.7, 10), red, 0, 3.4, 0))
            const lamp = mesh(new THREE.SphereGeometry(0.62, 10, 8), std('#FFE08A', { emissive: '#FFC940', emissiveIntensity: 1.2 }), 0, 5.6, 0)
            g.add(lamp)
            g.add(mesh(new THREE.ConeGeometry(0.95, 0.9, 10), red, 0, 6.4, 0))
            const beam = new THREE.Mesh(
              new THREE.ConeGeometry(1.6, 12, 16, 1, true),
              new THREE.MeshBasicMaterial({ color: '#FFF3B0', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }),
            )
            beam.rotation.z = Math.PI / 2
            beam.position.x = 6
            const pivot = new THREE.Group()
            pivot.position.y = 5.6
            pivot.add(beam)
            g.add(pivot)
            out.spin = pivot; out.pulse = lamp
            break
          }
          case 'customer': { // little village
            const cols = ['#F0855F', '#38BDF8', '#A78BFA']
            ;[[-1.3, 0], [1.2, -0.6], [0.2, 1.4]].forEach(([x, z], k) => {
              g.add(mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), white, x, 0.6, z))
              const roof = mesh(new THREE.ConeGeometry(1.15, 1.0, 4), std(cols[k]), x, 1.7, z)
              roof.rotation.y = Math.PI / 4
              g.add(roof)
            })
            break
          }
          case 'content': { // big screen on a stand (glows)
            g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.4, 6), std('#333A45'), -0.9, 1.2, 0))
            g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.4, 6), std('#333A45'), 0.9, 1.2, 0))
            g.add(mesh(new THREE.BoxGeometry(3.4, 2.2, 0.25), std('#1D222B'), 0, 3.3, 0))
            const face = mesh(new THREE.PlaneGeometry(3.0, 1.8), new THREE.MeshStandardMaterial({ color: color, emissive: color, emissiveIntensity: 0.9 }), 0, 3.3, 0.14)
            g.add(face)
            g.add(mesh(new THREE.ConeGeometry(0.45, 0.7, 3), white, 0.1, 3.3, 0.2).rotateZ(-Math.PI / 2))
            out.pulse = face
            break
          }
          case 'task': { // notice board with checklist
            g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 6), wood, -1.1, 1.8, 0))
            g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 6), wood, 1.1, 1.8, 0))
            g.add(mesh(new THREE.BoxGeometry(2.8, 2.0, 0.2), std('#C9A36B'), 0, 2.8, 0))
            for (let k = 0; k < 3; k++) {
              g.add(mesh(new THREE.BoxGeometry(0.35, 0.35, 0.05), std(k < 2 ? '#3DD68C' : '#E9ECF2'), -0.85, 3.4 - k * 0.58, 0.13))
              g.add(mesh(new THREE.BoxGeometry(1.5, 0.12, 0.05), std('#5A3A22'), 0.35, 3.4 - k * 0.58, 0.13))
            }
            break
          }
          case 'approvals': { // bell tower — bell swings when something waits
            g.add(mesh(new THREE.BoxGeometry(1.8, 3.6, 1.8), std('#D9CBB0'), 0, 1.8, 0))
            const roof = mesh(new THREE.ConeGeometry(1.6, 1.6, 4), std('#F0855F'), 0, 5.3, 0)
            roof.rotation.y = Math.PI / 4
            g.add(roof)
            const pivot = new THREE.Group()
            pivot.position.set(0, 4.4, 0)
            const bell = mesh(new THREE.SphereGeometry(0.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.6), gold, 0, -0.5, 0)
            pivot.add(bell)
            g.add(pivot)
            out.swing = pivot
            break
          }
          case 'employees': { // friendly robot
            const teal = std('#2DD4BF')
            const bob = new THREE.Group()
            bob.add(mesh(new THREE.BoxGeometry(1.6, 1.8, 1.1), teal, 0, 1.4, 0))
            bob.add(mesh(new THREE.BoxGeometry(1.3, 1.0, 1.0), std('#E9ECF2'), 0, 2.9, 0))
            const eyeMat = std('#38BDF8', { emissive: '#38BDF8', emissiveIntensity: 1.4 })
            bob.add(mesh(new THREE.SphereGeometry(0.15, 8, 6), eyeMat, -0.28, 2.95, 0.51))
            bob.add(mesh(new THREE.SphereGeometry(0.15, 8, 6), eyeMat, 0.28, 2.95, 0.51))
            bob.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 5), std('#333A45'), 0, 3.7, 0))
            bob.add(mesh(new THREE.SphereGeometry(0.18, 8, 6), std('#F0855F', { emissive: '#F0855F', emissiveIntensity: 1 }), 0, 4.05, 0))
            bob.add(mesh(new THREE.BoxGeometry(0.35, 1.2, 0.35), teal, -1.0, 1.5, 0))
            bob.add(mesh(new THREE.BoxGeometry(0.35, 1.2, 0.35), teal, 1.0, 1.5, 0))
            g.add(bob)
            out.bob = bob
            break
          }
          case 'vault': { // steel vault with round gold door
            g.add(mesh(new THREE.BoxGeometry(2.8, 2.6, 2.2), std('#59626F', { metalness: 0.6, roughness: 0.4 }), 0, 1.3, 0))
            const door = mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.2, 20), gold, 0, 1.3, 1.15)
            door.rotation.x = Math.PI / 2
            g.add(door)
            const wheel = mesh(new THREE.TorusGeometry(0.45, 0.07, 6, 16), std('#3A3F48'), 0, 1.3, 1.3)
            g.add(wheel)
            out.spin = wheel
            break
          }
          case 'admin': { // small fort tower
            const stone = std('#A8A29A')
            g.add(mesh(new THREE.CylinderGeometry(1.3, 1.5, 4, 10), stone, 0, 2, 0))
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2
              g.add(mesh(new THREE.BoxGeometry(0.45, 0.55, 0.45), stone, Math.cos(a) * 1.15, 4.25, Math.sin(a) * 1.15))
            }
            break
          }
        }
        return { g, ...out }
      }

      depts.forEach((d, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2
        const r = 44 + (i % 2 ? 5 : 0)
        const group = new THREE.Group()
        group.position.set(Math.cos(a) * r, H[i % H.length], Math.sin(a) * r)
        group.rotation.y = -a + Math.PI / 2 // landmark faces the middle of the sea
        group.userData.href = d.href

        const grand = buildGrand({ THREE, std, mesh, gold, small }, d.key)
        if (!grand?.replaceBase) {
          const big = grand ? 1.35 : 1
          const R = 7.2 * big
          const fb = floatBase(THREE, tex, R, i + 1, { shadows: !small, tufts: small ? 60 : 180, trees: grand ? 3 : 2, waterfall: i % 2 === 0, fallLen: group.position.y + 0.4 - OY })
          group.add(fb.g)
          if (fb.fall) falls.push(fb.fall)
          if (!grand) {
            const hill = mesh(new THREE.SphereGeometry(4.2, 14, 8), i % 2 ? grass : grass2, 0, 0.6, -0.6)
            hill.scale.y = 0.3
            group.add(hill)
          }
        }
        if (grand) updates.push((t, dt) => grand.update?.(t, dt, !!d.alert))

        const lm = grand ? { g: grand.g } as ReturnType<typeof landmark> : landmark(d.key, d.color)
        lm.g.position.set(0, grand ? (grand.replaceBase ? 0 : 1.2) : 1.6, grand ? 0 : 0.6)
        group.add(lm.g)
        const labelY = grand ? grand.height + 2 : 11.5

        // Department flag in its colour
        group.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 6.5, 5), std('#D8D8D8'), grand ? 6.4 : 3.2, 3.6, grand ? 4.2 : 2.4))
        const flag = mesh(new THREE.PlaneGeometry(1.8, 1.1, 6, 1), new THREE.MeshStandardMaterial({ color: d.color, side: THREE.DoubleSide, roughness: 0.8 }), grand ? 7.3 : 4.1, 6.3, grand ? 4.2 : 2.4)
        group.add(flag)

        islandsGroup.add(group)
        // One crew member per island, standing on the beach facing the open sea.
        const crew = makeCrew(THREE, d.key, !small)
        let crewBase: T.Vector3 | undefined
        if (crew) {
          const inward = new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a))
          const side = new THREE.Vector3(-inward.z, 0, inward.x)
          crewBase = group.position.clone().addScaledVector(inward, grand ? 5.6 : 2.2).addScaledVector(side, grand ? -4.6 : -3.6)
          crewBase.y = grand?.replaceBase ? (d.key === 'customer' ? 2.2 : 0.4) : 0.62
          crew.root.position.copy(crewBase)
          crew.root.scale.setScalar(small ? 1.9 : 1.6)
          islandsGroup.add(crew.root)
        }
        islands.push({ ground: grand?.replaceBase ? (d.key === 'customer' ? 2.2 : 0.4) : 0.6, group, anchor: new THREE.Vector3(group.position.x, labelY, group.position.z), flag, ...lm, crew: crew ?? undefined, crewBase })
      })

      // ── Rope bridges linking neighbouring islands ────────────────
      const plankMat = std('#9A6A3E')
      const postMat = std('#5A3A22')
      const ropeMat = new THREE.LineBasicMaterial({ color: '#C9A36B' })
      const radiusOf = (k: number) => (depts[k].key === 'customer' ? 7.2 : ['admin', 'content', 'cash_in', 'vault', 'approvals'].includes(depts[k].key) ? 9.0 : depts[k].key === 'employees' ? 3.4 : 6.8)
      const walkGroup = new THREE.Group() // never rendered: the ground the player walks on
      const walkMat = new THREE.MeshBasicMaterial()
      islands.forEach((s, k) => {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(radiusOf(k) + 0.2, radiusOf(k) + 0.2, 0.2, 24), walkMat)
        disc.position.copy(s.group.position).setY(s.group.position.y + (s.ground ?? 0.6) - 0.1)
        walkGroup.add(disc)
      })
      islandsGroup.updateMatrixWorld(true)
      const splashes: T.Sprite[] = []
      falls.forEach((f) => {
        const fp = f.getWorldPosition(new THREE.Vector3())
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.cloud, transparent: true, depthWrite: false, opacity: 0.85 }))
        sp.position.set(fp.x, OY + 2.5, fp.z)
        sp.scale.setScalar(9)
        scene.add(sp)
        splashes.push(sp)
      })
      // Each plank remembers where it rests so the bridge can sway and bounce.
      const bridgeParts: { pl: T.Mesh; wb: T.Mesh; base: T.Vector3; side: T.Vector3; u: number; k: number; posts: T.Mesh[] }[] = []
      const bridgeRopes: { line: T.Line; pts: T.Vector3[]; parts: number[]; sgn: number }[] = []
      for (let k = 0; k < n; k++) {
        const A = islands[k].group.position, B = islands[(k + 1) % n].group.position
        const dir = B.clone().sub(A).setY(0).normalize()
        const p0 = A.clone().addScaledVector(dir, radiusOf(k) - 0.6)
        const p1 = B.clone().addScaledVector(dir, -(radiusOf((k + 1) % n) - 0.6))
        const len = p0.distanceTo(p1)
        if (len < 2) continue
        const bridge = new THREE.Group()
        const planks = Math.max(4, Math.round(len / 0.75))
        const yaw = Math.atan2(dir.x, dir.z)
        const left: T.Vector3[] = [], right: T.Vector3[] = []
        const side = new THREE.Vector3(dir.z, 0, -dir.x)
        const first = bridgeParts.length
        for (let j = 0; j <= planks; j++) {
          const u = j / planks
          const pt = p0.clone().lerp(p1, u)
          pt.y = A.y + (B.y - A.y) * u + 0.75 - Math.sin(u * Math.PI) * 0.6
          const pl = mesh(new THREE.BoxGeometry(2.2, 0.12, 0.5), plankMat, pt.x, pt.y, pt.z)
          pl.rotation.y = yaw + Math.PI / 2
          pl.rotation.z = Math.cos(u * Math.PI) * 0.12 * (dir.x >= 0 ? 1 : -1) * 0
          bridge.add(pl)
          const wb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, (len / planks) * 1.7), walkMat)
          wb.position.set(pt.x, pt.y - 0.04, pt.z)
          wb.rotation.y = yaw
          walkGroup.add(wb)
          left.push(pt.clone().addScaledVector(side, 1.05).setY(pt.y + 1.0))
          right.push(pt.clone().addScaledVector(side, -1.05).setY(pt.y + 1.0))
          const posts: T.Mesh[] = []
          if (j === 0 || j === planks || j % 4 === 0) {
            for (const sgn of [1, -1]) {
              const pp = pt.clone().addScaledVector(side, 1.05 * sgn)
              const post = mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 5), postMat, pp.x, pt.y + 0.5, pp.z)
              post.userData.off = pp.clone().sub(pt).setY(0.5)
              bridge.add(post)
              posts.push(post)
            }
          }
          bridgeParts.push({ pl, wb, base: pt.clone(), side, u, k, posts })
        }
        const idx = Array.from({ length: planks + 1 }, (_, j) => first + j)
        const lineL = new THREE.Line(new THREE.BufferGeometry().setFromPoints(left), ropeMat)
        const lineR = new THREE.Line(new THREE.BufferGeometry().setFromPoints(right), ropeMat)
        bridge.add(lineL, lineR)
        bridgeRopes.push({ line: lineL, pts: left, parts: idx, sgn: 1 }, { line: lineR, pts: right, parts: idx, sgn: -1 })
        islandsGroup.add(bridge)
      }

      // ── The ship (original design) ──────────────────────────────
      // Original crew emblem: rope ring, teal badge, crossed bones and a
      // friendly skull wearing a navy captain hat with a gold coin badge.
      const drawLogo = (x: CanvasRenderingContext2D, cx: number, cy: number, s: number) => {
        x.save(); x.translate(cx, cy); x.scale(s, s)
        x.beginPath(); x.arc(0, 0, 92, 0, Math.PI * 2); x.fillStyle = '#7A4E2A'; x.fill()
        x.setLineDash([10, 7]); x.lineWidth = 5; x.strokeStyle = '#C79B67'; x.beginPath(); x.arc(0, 0, 86, 0, Math.PI * 2); x.stroke(); x.setLineDash([])
        x.beginPath(); x.arc(0, 0, 78, 0, Math.PI * 2); x.fillStyle = '#167F86'; x.fill()
        // crossed bones
        x.lineCap = 'round'; x.strokeStyle = '#F7F1E3'; x.lineWidth = 15
        for (const sg of [1, -1]) {
          x.beginPath(); x.moveTo(-58 * sg, -46); x.lineTo(58 * sg, 50); x.stroke()
          for (const [bx, by] of [[-58 * sg, -46], [58 * sg, 50]]) {
            x.fillStyle = '#F7F1E3'; x.beginPath(); x.arc(bx - 6, by + 2 * sg, 9, 0, 7); x.arc(bx + 4, by - 6, 9, 0, 7); x.fill()
          }
        }
        // skull
        x.fillStyle = '#FBF7EE'; x.beginPath(); x.ellipse(0, 4, 38, 36, 0, 0, Math.PI * 2); x.fill()
        x.fillRect(-22, 28, 44, 24); x.strokeStyle = '#6B5E4E'; x.lineWidth = 2
        for (let k = -2; k <= 2; k++) { x.beginPath(); x.moveTo(k * 8.5, 34); x.lineTo(k * 8.5, 50); x.stroke() }
        x.fillStyle = '#20232B'
        x.beginPath(); x.ellipse(-14, 8, 10, 12, 0, 0, Math.PI * 2); x.fill()
        x.beginPath(); x.ellipse(14, 8, 10, 12, 0, 0, Math.PI * 2); x.fill()
        x.beginPath(); x.moveTo(0, 18); x.lineTo(-5, 27); x.lineTo(5, 27); x.closePath(); x.fill()
        x.fillStyle = '#FFFFFF'
        for (const ex of [-11, 17]) { x.beginPath(); x.arc(ex, 4, 3, 0, 7); x.fill() }
        // navy captain hat with gold band + coin
        x.fillStyle = '#1D4E89'; x.beginPath(); x.ellipse(0, -26, 58, 11, 0, 0, Math.PI * 2); x.fill()
        x.beginPath(); x.moveTo(-34, -28); x.quadraticCurveTo(-30, -66, 0, -66); x.quadraticCurveTo(30, -66, 34, -28); x.closePath(); x.fill()
        x.fillStyle = '#F5B83D'; x.fillRect(-34, -38, 68, 9)
        x.beginPath(); x.arc(0, -50, 11, 0, 7); x.fill(); x.strokeStyle = '#B9822A'; x.lineWidth = 2.5; x.stroke()
        x.fillStyle = '#7A4E12'; x.font = 'bold 10px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('RM', 0, -49.5)
        x.restore()
      }
      const flagTex = (() => {
        const c = document.createElement('canvas')
        c.width = 256; c.height = 180
        const x = c.getContext('2d')!
        x.fillStyle = '#15181F'; x.fillRect(0, 0, 256, 180)
        drawLogo(x, 128, 90, 0.85)
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
        return t
      })()
      const sailTex = (() => {
        const c = document.createElement('canvas')
        c.width = 256; c.height = 256
        const x = c.getContext('2d')!
        x.fillStyle = '#F3E6C8'; x.fillRect(0, 0, 256, 256)
        x.strokeStyle = 'rgba(150,120,80,.25)'; x.lineWidth = 2
        for (let k = 1; k < 6; k++) { x.beginPath(); x.moveTo(k * 43, 0); x.lineTo(k * 43, 256); x.stroke() }
        drawLogo(x, 128, 112, 1)
        x.fillStyle = '#8E2F3A'; x.font = 'bold 26px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
        x.fillText('CASHFLOW', 128, 228)
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
        return t
      })()
      const stripeTex = (() => {
        const c = document.createElement('canvas')
        c.width = 128; c.height = 64
        const x = c.getContext('2d')!
        for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#F3E6C8' : '#C8323C'; x.fillRect(k * 16, 0, 16, 64) }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
        return t
      })()
      const billow = (g: T.PlaneGeometry, amt: number) => {
        const p = g.attributes.position as T.BufferAttribute
        const w = g.parameters.width, h = g.parameters.height
        for (let k = 0; k < p.count; k++) {
          const u = p.getX(k) / w + 0.5, v = p.getY(k) / h + 0.5
          p.setZ(k, Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.9 + 0.2) * amt)
        }
        g.computeVertexNormals()
        return g
      }

      const ship = new THREE.Group()
      const hullShape = new THREE.Shape()
      hullShape.moveTo(-3.4, 1.3)
      hullShape.lineTo(3.2, 1.3)
      hullShape.quadraticCurveTo(4.4, 1.6, 4.6, 2.0)
      hullShape.quadraticCurveTo(3.8, -0.2, 2.2, -0.8)
      hullShape.lineTo(-2.4, -0.8)
      hullShape.quadraticCurveTo(-3.4, -0.5, -3.6, 1.6)
      const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 2.4, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.35, bevelSegments: 3, curveSegments: 8 })
      hullGeo.translate(0, 0, -1.2)
      ship.add(mesh(hullGeo, std('#7A4526')))
      ship.add(mesh(new THREE.BoxGeometry(7.2, 0.16, 2.9), std('#C79B67'), 0.3, 1.45, 0))
      ship.add(mesh(new THREE.BoxGeometry(7.6, 0.22, 3.3), gold, 0.2, 0.75, 0)) // gold trim
      ship.add(mesh(new THREE.BoxGeometry(1.8, 1.2, 2.6), std('#8E5530'), -2.6, 2.1, 0)) // stern cabin
      const fig = mesh(new THREE.ConeGeometry(0.35, 1.6, 6), gold, 5.0, 2.2, 0) // gold bow ornament
      fig.rotation.z = -Math.PI / 2.4
      ship.add(fig)
      ship.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 5), wood, 5.4, 2.4, 0).rotateZ(-1.1)) // bowsprit
      ship.add(mesh(new THREE.CylinderGeometry(0.13, 0.16, 9.5, 6), wood, 0.4, 5.9, 0))
      ship.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.2, 5), wood, 0.4, 9.4, 0).rotateX(Math.PI / 2)) // yard
      ship.add(mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.5, 8), wood, 0.4, 10.6, 0)) // crow's nest
      const mainSail = new THREE.Mesh(billow(new THREE.PlaneGeometry(5.0, 4.8, 12, 12), 0.9), new THREE.MeshStandardMaterial({ map: sailTex, side: THREE.DoubleSide, roughness: 0.9 }))
      mainSail.rotation.y = Math.PI / 2
      mainSail.position.set(0.75, 6.9, 0)
      mainSail.castShadow = !small
      ship.add(mainSail)
      const lowSail = new THREE.Mesh(billow(new THREE.PlaneGeometry(3.6, 1.5, 8, 4), 0.4), new THREE.MeshStandardMaterial({ map: stripeTex, side: THREE.DoubleSide, roughness: 0.9 }))
      lowSail.rotation.y = Math.PI / 2
      lowSail.position.set(0.6, 3.6, 0)
      ship.add(lowSail)
      const pennant = mesh(new THREE.PlaneGeometry(1.4, 0.8, 6, 1), new THREE.MeshStandardMaterial({ color: '#2DD4BF', side: THREE.DoubleSide }), -0.3, 11.3, 0)
      ship.add(pennant)
      const shipFlag = mesh(new THREE.PlaneGeometry(2.4, 1.7, 8, 1), new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.85 }), -0.9, 12.4, 0)
      shipFlag.rotation.y = Math.PI / 2
      ship.add(shipFlag)
      ship.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), wood, 0.4, 12.0, 0))
      const flagBase0 = Float32Array.from((shipFlag.geometry.attributes.position as T.BufferAttribute).array)
      // The skipper stands on deck with arms crossed (he hops off when you walk)
      const skipper = makeCrew(THREE, 'skipper', !small)!
      skipper.root.position.set(2.6, 1.55, 0)
      skipper.root.rotation.y = Math.PI / 2
      skipper.root.scale.setScalar(0.85)
      ship.add(skipper.root)
      ship.scale.setScalar(small ? 1.9 : 1.7)
      scene.add(ship)

      // Bow spray particles
      const sprayN = 60
      const sprayGeo = new THREE.BufferGeometry()
      const sprayPos = new Float32Array(sprayN * 3)
      const sprayLife = new Float32Array(sprayN).map(() => Math.random())
      sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3))
      const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: '#FFFFFF', size: 0.35, transparent: true, opacity: 0.85 }))
      scene.add(spray)

      // ── Walk mode: the skipper walks the islands and bridges ──────
      const player = makeCrew(THREE, 'skipper', !small)!
      player.root.scale.setScalar(1.5)
      player.root.rotation.order = 'YXZ' // lean forward when flying
      player.root.visible = false
      scene.add(player.root)
      const pState = { placed: false, yaw: 0, pos: new THREE.Vector3(), vy: 0, grounded: true }
      const downV = new THREE.Vector3(0, -1, 0)
      const groundRay = new THREE.Raycaster()
      groundRay.far = 9
      const rayFrom = new THREE.Vector3()
      const groundAt = (x: number, y: number, z: number, reach = 9, lift = 3) => {
        groundRay.far = reach
        groundRay.set(rayFrom.set(x, y + lift, z), downV)
        const hit = groundRay.intersectObject(walkGroup, true)[0]
        return hit ? hit.point.y : null
      }
      // put the walker back on an island (start, or after a splash into the sea)
      const placeOn = (i: number) => {
        const c = islands[i].group.position
        const inward = new THREE.Vector3(-c.x, 0, -c.z).normalize()
        pState.pos.copy(c).addScaledVector(inward, radiusOf(i) - 1.5)
        pState.pos.y = c.y + (islands[i].ground ?? 0.6) + islandsGroup.position.y
        const nx = islands[(i + 1) % n].group.position
        pState.yaw = Math.atan2(nx.x - pState.pos.x, nx.z - pState.pos.z)
        pState.vy = 0
        pState.grounded = true
      }
      // the ship: auto-sails a loop, or you take the wheel in Sail mode
      const sState = { x: 24, z: 0, hd: 0, speed: 1.7 }
      let wasMode: 'look' | 'walk' | 'sail' = 'look'
      const savedCam = new THREE.Vector3()
      const lookAtP = new THREE.Vector3()
      const v2 = new THREE.Vector3()
      let nearIdx = -1
      if (process.env.NODE_ENV !== 'production') (window as unknown as { __cfoWalk?: unknown }).__cfoWalk = { pState, sState, camera, islands: islands.map((s) => s.group.position), crews: islands.map((s) => s.crew?.root) }
      const reportNear = (i: number) => { nearIdx = i; nearRef.current = i < 0 ? null : i; setNear(i < 0 ? null : i) }

      // ── Controls ────────────────────────────────────────────────
      const controls = new OrbitControls(camera, renderer.domElement)
      controls.target.set(0, 1, 0)
      controls.enableDamping = true
      controls.enablePan = false
      controls.enableZoom = false // keep the page's own scrolling
      controls.minPolarAngle = 0.55
      controls.maxPolarAngle = 1.42
      controls.autoRotate = !still
      controls.autoRotateSpeed = 0.35
      controls.minDistance = 22
      controls.maxDistance = 280
      zoomFn.current = (f: number) => {
        if (modeRef.current === 'look') {
          const d = Math.max(controls.minDistance, Math.min(controls.maxDistance, camera.position.distanceTo(controls.target) * f))
          camera.position.sub(controls.target).setLength(d).add(controls.target)
        } else chaseRef.current = Math.max(0.35, Math.min(2.6, chaseRef.current * f))
      }
      if (coarse) {
        controls.enableRotate = false // phones: page scrolls normally, world turns on its own
        renderer.domElement.style.touchAction = 'pan-y'
      }

      // Click/tap an island to open that department.
      const ray = new THREE.Raycaster()
      const ptr = new THREE.Vector2()
      let downAt: [number, number] | null = null
      const onDown = (e: PointerEvent) => { downAt = [e.clientX, e.clientY] }
      // ── Interacting figures: click a crew member and they jump, cheer and talk ──
      const LINES: Record<string, (d: Dept) => string[]> = {
        cash_in: (d) => [`Ahoy! ${d.stat} has come in. Keep it flowing! 💰`, 'Every coin counts, captain!'],
        cash_out: (d) => [`We've spent ${d.stat}. I write down every coin.`, 'Receipts go to Telegram, I file them here.'],
        lead: (d) => [`Land ho! ${d.stat} on the horizon.`, 'I spot new leads with my spyglass 🔭'],
        customer: (d) => [`Welcome to the harbour! ${d.stat}.`, 'Happy customers come back again!'],
        content: (d) => [`Rolling! 🎬 ${d.stat}.`, 'Lights, camera, content!'],
        task: (d) => [`${d.stat} on the board.`, 'Done is better than perfect, matey!'],
        approvals: (d) => [d.alert ? `Ding ding! 🔔 ${d.stat} — check Telegram!` : 'All quiet. Nothing waiting for you.', 'I ring the bell when a robot needs your yes.'],
        employees: (d) => [`Beep boop! ${d.stat} at your service 🤖`, 'We robots never sleep.'],
        vault: (d) => [`${d.stat} locked safe in the vault 🗄️`, 'Only the captain has the keys.'],
        admin: (d) => [`Admiral here. ${d.stat} on the crew list.`, 'Steady as she goes!'],
      }
      const reactAt: number[] = islands.map(() => -99)
      let skipperReactAt = -99
      let bubbleObj: T.Object3D | null = null
      let bubbleUntil = 0
      const talkCount: number[] = islands.map(() => 0)
      const say = (text: string, obj: T.Object3D) => {
        bubbleObj = obj
        bubbleUntil = t + 4.5
        if (bubbleRef.current) bubbleRef.current.textContent = text
      }
      const poke = (i: number) => {
        const d = depts[i]
        const lines = (LINES[d.key] ?? (() => [`${d.emoji} ${d.name}: ${d.stat}`]))(d)
        reactAt[i] = t
        say(lines[talkCount[i]++ % lines.length], islands[i].crew!.root)
      }
      // an invisible, bigger "hit box" round each figure makes them easy to click
      const hitMat = new THREE.MeshBasicMaterial({ visible: false })
      const hitGeo = new THREE.CylinderGeometry(1.3, 1.3, 3.4, 8)
      const crewRoots = () => {
        const out: T.Object3D[] = []
        const add = (root: T.Object3D, idx: number) => {
          root.userData.crewIdx = idx
          const hb = new THREE.Mesh(hitGeo, hitMat)
          hb.position.y = 1.5
          root.add(hb)
          out.push(root)
        }
        islands.forEach((s, i) => { if (s.crew) add(s.crew.root, i) })
        add(skipper.root, -2)
        return out
      }
      const crewList = crewRoots()
      elephant.root.userData.crewIdx = -3
      crewList.push(elephant.root)
      const pick3 = <X,>(a: X[]) => a[Math.floor(Math.random() * a.length)]
      const crewHit = () => {
        const hit = ray.intersectObjects(crewList, true)[0]
        if (!hit) return null
        let o: T.Object3D | null = hit.object
        while (o && o.userData.crewIdx === undefined) o = o.parent
        return o ? (o.userData.crewIdx as number) : null
      }
      const onUp = (e: PointerEvent) => {
        if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return
        const r = renderer.domElement.getBoundingClientRect()
        ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
        ray.setFromCamera(ptr, camera)
        const who = crewHit()
        if (who === -3) {
          elState.reactAt = t
          say(pick3(['PAWOOOO! 🐘', 'I carry a forest on my back!', 'Hello, little captain!', 'Slow and steady crosses every sea.']), elephant.headG)
          return
        }
        if (who === -2) {
          skipperReactAt = t
          say(modeRef.current === 'sail' ? 'Full sail ahead! ⛵' : 'Press ⛵ Sail to take the wheel, captain!', skipper.root)
          return
        }
        if (who !== null) { poke(who); return }
        if (modeRef.current !== 'look') return
        const hit = ray.intersectObjects(islands.map((s) => s.group), true)[0]
        if (!hit) return
        let o: T.Object3D | null = hit.object
        while (o && !o.userData.href) o = o.parent
        if (o?.userData.href) router.push(o.userData.href)
      }
      const onMove = (e: PointerEvent) => {
        if (coarse) return
        const r = renderer.domElement.getBoundingClientRect()
        ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
        ray.setFromCamera(ptr, camera)
        const over = crewHit() !== null || (modeRef.current === 'look' && ray.intersectObjects(islands.map((s) => s.group), true).length > 0)
        renderer.domElement.style.cursor = over ? 'pointer' : modeRef.current === 'look' ? 'grab' : 'default'
      }
      renderer.domElement.addEventListener('pointerdown', onDown)
      renderer.domElement.addEventListener('pointerup', onUp)
      renderer.domElement.addEventListener('pointermove', onMove)

      // ── Size ────────────────────────────────────────────────────
      let w = 1, h = 1
      const resize = () => {
        w = mount.clientWidth; h = mount.clientHeight
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        // Back the camera up until the whole ring of islands fits the width.
        const halfV = (camera.fov * Math.PI) / 360
        const halfH = Math.atan(Math.tan(halfV) * camera.aspect)
        const tall = camera.aspect < 1
        // Tall (phone) screens look down from higher up so the ring fills the frame.
        const dist = tall ? Math.min(220, 68 / Math.tan(halfH)) : Math.min(190, Math.max(80, 66 / Math.tan(halfH), 54 / Math.tan(halfV)))
        const dir = camera.position.clone().sub(controls.target).normalize()
        if (tall) {
          const az = Math.atan2(dir.x, dir.z)
          const polar = 0.9
          dir.set(Math.sin(polar) * Math.sin(az), Math.cos(polar), Math.sin(polar) * Math.cos(az))
        }
        camera.position.copy(controls.target).addScaledVector(dir, dist)
      }
      resize()
      const ro = new ResizeObserver(resize)
      ro.observe(mount)

      // Pause when scrolled off-screen or tab hidden.
      let visible = true
      const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting })
      io.observe(mount)

      // ── Animate ─────────────────────────────────────────────────
      const v = new THREE.Vector3()
      const clock = new THREE.Clock()
      const flagBase = islands.map((s) => Float32Array.from((s.flag.geometry.attributes.position as T.BufferAttribute).array))
      let raf = 0
      let t = 0

      const frame = () => {
        raf = requestAnimationFrame(frame)
        if (!visible || document.hidden) { clock.getDelta(); return }
        const dt = Math.min(clock.getDelta(), 0.05)
        if (!still) t += dt

        // the whole archipelago floats gently
        islandsGroup.position.y = Math.sin(t * 0.6) * 0.45
        islandsGroup.rotation.z = Math.sin(t * 0.25) * 0.008
        tex.water.offset.y = -t * 0.9
        if (!still) updateOcean(t)
        splashes.forEach((sp, k) => { sp.scale.setScalar(8 + Math.sin(t * 3 + k) * 1.5); (sp.material as T.SpriteMaterial).opacity = 0.7 + Math.sin(t * 4 + k) * 0.15 })
        {
          const fp = shipFlag.geometry.attributes.position as T.BufferAttribute
          for (let k = 0; k < fp.count; k++) { const x0 = flagBase0[k * 3]; fp.setZ(k, Math.sin(x0 * 2.5 + t * 6) * 0.15 * (x0 + 1.2)) }
          fp.needsUpdate = true
        }
        const mode = modeRef.current
        {
          const fs = fullRef.current
          if (controls.enableZoom !== fs) {
            controls.enableZoom = fs
            if (coarse) {
              controls.enableRotate = fs
              renderer.domElement.style.touchAction = fs ? 'none' : 'pan-y'
            }
          }
        }
        skipper.anim = t - skipperReactAt < 2 ? 'cheer' : mode === 'sail' ? 'wave' : 'cross'
        animateCrew(skipper, t, 4, false)
        clouds.children.forEach((c, k) => { c.position.x += Math.sin(k) * dt * 0.6 })

        // sun rays turn slowly; birds glide in circles and flap now and then
        sunRays.rotation.z += dt * 0.03
        birds.forEach((b) => {
          const a = t * b.sp * b.dir + b.ph
          b.g.position.set(Math.cos(a) * b.r, b.y + Math.sin(t * 0.7 + b.ph) * 2, Math.sin(a) * b.r)
          b.g.rotation.set(0, b.dir > 0 ? -a : Math.PI - a, b.dir * 0.25)
          const flap = Math.sin(t * 9 + b.ph) > -0.2 && Math.sin(t * 0.6 + b.ph) > 0 ? Math.sin(t * 11 + b.ph) * 0.6 : 0.12
          b.wl.rotation.z = flap
          b.wr.rotation.z = -flap
        })

        // flying fish leap out of the waves in little schools
        fishes.forEach((f, k) => {
          const u = (t - f.t0) / f.dur
          if (u > 1.25) { launch(f, t, fishes[(k + 1) % fishes.length].a); return }
          const sm = f.sp.material as T.SpriteMaterial
          if (u < 0) { f.g.visible = false; sm.opacity = 0; return }
          const uu = Math.min(1, u)
          const x = f.a.x + (f.b.x - f.a.x) * uu, z = f.a.z + (f.b.z - f.a.z) * uu
          const lift = (f.h + 1.6) * 4 * uu * (1 - uu) - 1.6
          f.g.visible = u <= 1
          f.g.position.set(x, OY + wave(x, z, t) + lift, z)
          const dist = f.a.distanceTo(f.b)
          f.g.rotation.y = Math.atan2(f.b.x - f.a.x, f.b.z - f.a.z)
          f.g.rotation.x = -Math.atan2((f.h + 1.6) * 4 * (1 - 2 * uu), dist)
          const fl = Math.sin(t * 30 + k) * 0.35
          f.fl.rotation.z = fl; f.fr.rotation.z = -fl
          // splash where it leaves and where it lands
          if (u < 0.22) { f.sp.position.set(f.a.x, OY + wave(f.a.x, f.a.z, t) + 1, f.a.z); sm.opacity = 0.9 * (1 - u / 0.22); f.sp.scale.setScalar(3 + u * 10) }
          else if (u > 0.85) { const v2u = (u - 0.85) / 0.4; f.sp.position.set(f.b.x, OY + wave(f.b.x, f.b.z, t) + 1, f.b.z); sm.opacity = 0.9 * (1 - v2u); f.sp.scale.setScalar(3 + v2u * 6) }
          else sm.opacity = 0
        })

        // the giant sea elephant strolls along the far side of the sea
        {
          const camAz = Math.atan2(camera.position.x, camera.position.z)
          const want = camAz + Math.PI + Math.sin(t * 0.04) * 0.45
          let diff = Math.atan2(Math.sin(want - elState.ang), Math.cos(want - elState.ang))
          const maxStep = (4.2 / elState.r) * dt
          const step = Math.max(-maxStep, Math.min(maxStep, diff))
          const moving = Math.abs(diff) > 0.03 && !still
          if (moving) elState.ang += step
          const a = elState.ang
          const ex = Math.sin(a) * elState.r, ez = Math.cos(a) * elState.r
          const faceWant = moving ? (step > 0 ? a : a + Math.PI) : a + Math.PI / 2
          diff = Math.atan2(Math.sin(faceWant - elState.face), Math.cos(faceWant - elState.face))
          elState.face += diff * Math.min(1, dt * 0.8)
          if (moving) elState.phase += dt * 1.6
          const E = elephant, S = E.S
          E.root.position.set(ex, OY - 0.9 * S + Math.abs(Math.sin(elState.phase)) * 0.12 * S, ez)
          E.root.rotation.y = elState.face
          E.legs.forEach((lg, k) => { lg.rotation.z = moving ? Math.sin(elState.phase + (k === 0 || k === 3 ? 0 : Math.PI)) * 0.28 : lg.rotation.z * 0.95 })
          const flap = Math.sin(t * 1.3) * 0.25 + 0.25
          E.ears[0].rotation.y = -flap; E.ears[1].rotation.y = flap
          E.headG.rotation.z = Math.sin(t * 0.5) * 0.05
          const happy = t - elState.reactAt < 3
          E.trunk.forEach((sg, k) => {
            const curl = happy ? 0.33 + Math.sin(t * 4) * 0.05 : 0.05 + k * 0.025
            sg.rotation.z = (k === 0 ? (happy ? 1.2 : 0.35) : curl) + Math.sin(t * 0.9 + k * 0.45) * 0.07
          })
        }

        // swaying rope bridges (the walk surface sways with them)
        bridgeParts.forEach((p) => {
          const amp = Math.sin(p.u * Math.PI)
          const bounce = Math.sin(t * 2.2 + p.k * 1.3 + p.u * 4) * 0.28 * amp
          const sway = Math.sin(t * 1.1 + p.k) * 0.35 * amp
          const x = p.base.x + p.side.x * sway, z = p.base.z + p.side.z * sway, y = p.base.y + bounce
          p.pl.position.set(x, y, z)
          p.pl.rotation.x = Math.cos(t * 1.1 + p.k) * 0.12 * amp
          p.wb.position.set(x, y - 0.04, z)
          p.posts.forEach((q) => q.position.set(x + q.userData.off.x, y + 0.5, z + q.userData.off.z))
        })
        bridgeRopes.forEach((r) => {
          const pos = r.line.geometry.attributes.position as T.BufferAttribute
          r.parts.forEach((pi, j) => {
            const p = bridgeParts[pi]
            pos.setXYZ(j, p.pl.position.x + p.side.x * 1.05 * r.sgn, p.pl.position.y + 1.0, p.pl.position.z + p.side.z * 1.05 * r.sgn)
          })
          pos.needsUpdate = true
        })

        // the ship: autopilot follows a loop round the islands, Sail mode = you steer
        {
          const keys = keysRef.current
          if (mode === 'sail') {
            const thr = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0)
            const turn = (keys.has('l') ? 1 : 0) - (keys.has('r') ? 1 : 0)
            sState.speed += thr * 9 * dt
            if (!thr) sState.speed *= 1 - dt * 0.25
            sState.speed = Math.max(-4, Math.min(18, sState.speed))
            sState.hd += turn * dt * (0.5 + Math.min(1, Math.abs(sState.speed) / 8)) * 0.9
          } else {
            const a = Math.atan2(sState.z, sState.x) + 0.35
            const tx = Math.cos(a) * 24, tz = Math.sin(a) * 24
            const want = Math.atan2(tx - sState.x, tz - sState.z)
            let dh = want - sState.hd
            dh = Math.atan2(Math.sin(dh), Math.cos(dh))
            sState.hd += Math.max(-0.5, Math.min(0.5, dh)) * dt
            sState.speed += (2.2 - sState.speed) * dt * 0.5
          }
          if (still && mode !== 'sail') sState.speed = 0
          sState.x += Math.sin(sState.hd) * sState.speed * dt
          sState.z += Math.cos(sState.hd) * sState.speed * dt
          const rr = Math.hypot(sState.x, sState.z)
          if (rr > 230) { sState.x *= 230 / rr; sState.z *= 230 / rr; sState.speed *= 0.5 }
        }
        const sx = sState.x, sz = sState.z
        const fx = Math.sin(sState.hd), fz = Math.cos(sState.hd) // heading
        const ahead = wave(sx + fx * 5, sz + fz * 5, t), behind = wave(sx - fx * 5, sz - fz * 5, t)
        const port = wave(sx - fz * 2.5, sz + fx * 2.5, t), stbd = wave(sx + fz * 2.5, sz - fx * 2.5, t)
        ship.position.set(sx, OY + (ahead + behind) / 2 + 0.3, sz)
        ship.rotation.set((port - stbd) * 0.12, sState.hd - Math.PI / 2, Math.atan2(ahead - behind, 10))
        ship.updateMatrixWorld()

        // bow spray
        const bow = new THREE.Vector3(5.2, 0.8, 0).applyMatrix4(ship.matrixWorld)
        for (let k = 0; k < sprayN; k++) {
          sprayLife[k] += dt * 1.4
          if (sprayLife[k] > 1) {
            sprayLife[k] = 0
            sprayPos[k * 3] = bow.x + (Math.random() - 0.5) * 1.2
            sprayPos[k * 3 + 1] = bow.y
            sprayPos[k * 3 + 2] = bow.z + (Math.random() - 0.5) * 1.2
          }
          const l = sprayLife[k]
          sprayPos[k * 3 + 1] = bow.y + Math.sin(l * Math.PI) * 1.6
          sprayPos[k * 3] += (Math.random() - 0.5) * 0.06
          sprayPos[k * 3 + 2] += (Math.random() - 0.5) * 0.06
        }
        sprayGeo.attributes.position.needsUpdate = true

        // island life
        islands.forEach((s, i) => {
          if (s.spin) s.spin.rotation.y += dt * 0.9
          if (s.pulse) (s.pulse.material as T.MeshStandardMaterial).emissiveIntensity = 0.9 + Math.sin(t * 3 + i) * 0.4
          if (s.bob) s.bob.position.y = Math.abs(Math.sin(t * 2.2)) * 0.35
          if (s.swing) s.swing.rotation.z = depts[i].alert || depts[i].key === 'cash_out' ? Math.sin(t * 3) * (depts[i].key === 'cash_out' ? 0.08 : 0.35) : 0
          const fp = s.flag.geometry.attributes.position as T.BufferAttribute
          const base = flagBase[i]
          for (let k = 0; k < fp.count; k++) {
            const x0 = base[k * 3]
            fp.setZ(k, Math.sin(x0 * 3 + t * 6 + i) * 0.18 * (x0 + 0.9))
          }
          fp.needsUpdate = true
        })
        // crew: stand on their island, face the camera, do their job
        islands.forEach((s, i) => {
          if (!s.crew || !s.crewBase) return
          const r = s.crew.root
          r.position.set(s.crewBase.x, s.crewBase.y + s.group.position.y, s.crewBase.z)
          r.rotation.y = Math.atan2(camera.position.x - r.position.x, camera.position.z - r.position.z)
          // a clicked (or greeted) crew member hops, spins and cheers for ~2s
          const since = t - reactAt[i]
          const base = s.crew.anim
          if (since < 2) {
            s.crew.anim = 'cheer'
            r.position.y += Math.abs(Math.sin(since * Math.PI * 2)) * 1.2 * (1 - since / 2)
            r.rotation.y += since < 0.6 ? since * Math.PI * 2 / 0.6 : 0
          }
          animateCrew(s.crew, t, i, !!depts[i].alert)
          s.crew.anim = base
          // walking past someone? they say hello (once in a while)
          if (mode === 'walk' && since > 12 && t > bubbleUntil && pState.pos.distanceTo(r.position) < 5) poke(i)
        })
        updates.forEach((u) => u(t, dt))
        for (let k = 0; k < SPK; k++) {
          spkPos[k * 3 + 1] += dt * 0.6
          spkPos[k * 3] += Math.sin(t + k) * dt * 0.3
          if (spkPos[k * 3 + 1] > 18 || Math.random() < 0.002) respawn(k)
        }
        spkGeo.attributes.position.needsUpdate = true
        spkMat.opacity = 0.65 + Math.sin(t * 7) * 0.25
        clouds.rotation.y = t * 0.01

        // ── modes: look (orbit) / walk (jump + fly) / sail (steer the ship) ──
        if (mode !== wasMode) {
          if (wasMode === 'look') savedCam.copy(camera.position)
          wasMode = mode
          player.root.visible = mode === 'walk'
          skipper.root.visible = mode !== 'walk' // the skipper hops off the ship to walk
          controls.enabled = mode === 'look'
          if (mode === 'walk') {
            if (!pState.placed) { placeOn(0); pState.placed = true }
            lookAtP.copy(pState.pos)
          } else if (mode === 'sail') {
            lookAtP.copy(ship.position)
            reportNear(-1)
          } else {
            camera.position.copy(savedCam)
            reportNear(-1)
          }
        }
        if (mode === 'walk') {
          walkGroup.position.copy(islandsGroup.position)
          walkGroup.rotation.copy(islandsGroup.rotation)
          walkGroup.updateMatrixWorld(true)
          const keys = keysRef.current
          const flyOn = flyRef.current
          const turn = (keys.has('l') ? 1 : 0) - (keys.has('r') ? 1 : 0)
          const fwd = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0)
          const up = keys.has('u'), down = keys.has('dn')
          pState.yaw += turn * dt * 2.4
          if (pState.grounded && up) { pState.vy = flyOn ? 10 : 15; pState.grounded = false } // jump / take off
          if (pState.grounded) {
            if (fwd) {
              // Try straight ahead; at an edge, slide along the rim (so you find
              // the bridges without precise steering). Jump or fly to leave an island.
              const step = (small ? 8 : 9) * fwd * dt
              for (const off of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35]) {
                const yw = pState.yaw + off
                const nx = pState.pos.x + Math.sin(yw) * step, nz = pState.pos.z + Math.cos(yw) * step
                const gy = groundAt(nx, pState.pos.y, nz)
                if (gy !== null && gy - pState.pos.y < 1.8) {
                  pState.pos.set(nx, gy, nz)
                  if (off) pState.yaw += off * dt * 3 // gently turn to follow the path
                  break
                }
              }
            } else {
              const gy = groundAt(pState.pos.x, pState.pos.y, pState.pos.z)
              if (gy !== null) pState.pos.y = gy
              else pState.grounded = false
            }
          } else {
            // in the air: steer freely towards any island
            if (flyOn) pState.vy = up ? 10 : down ? -12 : -1.2
            else pState.vy -= 32 * dt
            const step = (flyOn ? 16 : 11) * fwd * dt
            pState.pos.x += Math.sin(pState.yaw) * step
            pState.pos.z += Math.cos(pState.yaw) * step
            const ny = Math.min(70, pState.pos.y + pState.vy * dt)
            if (pState.vy <= 0) {
              const gy = groundAt(pState.pos.x, pState.pos.y, pState.pos.z, 0.6 + (pState.pos.y - ny) + 0.4, 0.6)
              if (gy !== null && ny <= gy) { pState.pos.y = gy; pState.vy = 0; pState.grounded = true }
              else pState.pos.y = ny
            } else pState.pos.y = ny
            if (Math.hypot(pState.pos.x, pState.pos.z) > 200) pState.pos.multiplyScalar(0.99)
            if (pState.pos.y < OY + 3) {
              // splash! back to the nearest island
              let best = 0, bd = Infinity
              islands.forEach((s, i) => { const d2 = Math.hypot(s.group.position.x - pState.pos.x, s.group.position.z - pState.pos.z); if (d2 < bd) { bd = d2; best = i } })
              placeOn(best)
              say('Splash! 🌊 Back on dry land. Try flying (F) next time!', player.root)
            }
          }
          player.anim = !pState.grounded ? (flyOn ? 'fly' : 'jump') : fwd || turn ? 'walk' : 'cross'
          player.root.position.copy(pState.pos)
          player.root.rotation.y = pState.yaw
          player.root.rotation.x = !pState.grounded && flyOn && fwd > 0 ? 0.7 : 0
          animateCrew(player, t, 0, false)
          const want = v2.set(-Math.sin(pState.yaw), 0, -Math.cos(pState.yaw)).multiplyScalar((small ? 15 : 13) * chaseRef.current).add(pState.pos)
          want.y += (small ? 8 : 6.5) * chaseRef.current
          const k = 1 - Math.exp(-dt * 4)
          camera.position.lerp(want, k)
          lookAtP.lerp(v.copy(pState.pos).setY(pState.pos.y + 2.5), k)
          camera.lookAt(lookAtP)
          let best = -1, bd = Infinity
          if (pState.grounded) islands.forEach((s, i) => {
            const d2 = Math.hypot(s.group.position.x - pState.pos.x, s.group.position.z - pState.pos.z)
            if (d2 < radiusOf(i) + 1.5 && d2 < bd) { bd = d2; best = i }
          })
          if (best !== nearIdx) reportNear(best)
        } else if (mode === 'sail') {
          const want = v2.set(-Math.sin(sState.hd), 0, -Math.cos(sState.hd)).multiplyScalar((small ? 34 : 30) * chaseRef.current).add(ship.position)
          want.y += (small ? 16 : 13) * chaseRef.current
          const k = 1 - Math.exp(-dt * 3)
          camera.position.lerp(want, k)
          lookAtP.lerp(v.copy(ship.position).setY(ship.position.y + 6), k)
          camera.lookAt(lookAtP)
        } else {
          controls.update()
        }
        renderer.render(scene, camera)

        // speech bubble above whoever is talking
        {
          const el = bubbleRef.current
          if (el) {
            if (bubbleObj && t < bubbleUntil) {
              v.setFromMatrixPosition(bubbleObj.matrixWorld)
              v.y += bubbleObj === player.root ? 4.6 : bubbleObj === skipper.root ? 4 : bubbleObj === elephant.headG ? 3.5 * elephant.S : 5
              v.project(camera)
              const on = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05
              el.style.transform = `translate3d(${(((v.x + 1) / 2) * w).toFixed(1)}px, ${(((1 - v.y) / 2) * h).toFixed(1)}px, 0) translate(-50%, -100%)`
              el.style.opacity = on ? String(Math.min(1, (bubbleUntil - t) * 2)) : '0'
            } else el.style.opacity = '0'
          }
        }

        // labels follow their islands
        islands.forEach((s, i) => {
          const el = labelRefs.current[i]
          if (!el) return
          v.copy(s.anchor)
          v.y += s.group.position.y
          const dist = v.distanceTo(camera.position)
          v.project(camera)
          const onScreen = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1
          const x = ((v.x + 1) / 2) * w
          const y = ((1 - v.y) / 2) * h
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`
          el.style.opacity = onScreen ? String(Math.max(0.55, Math.min(1, 1.6 - dist / 110))) : '0'
          el.style.zIndex = String(1000 - Math.round(dist))
          el.style.pointerEvents = onScreen ? 'auto' : 'none'
        })
      }
      frame()

      cleanup = () => {
        cancelAnimationFrame(raf)
        ro.disconnect()
        io.disconnect()
        controls.dispose()
        renderer.domElement.removeEventListener('pointerdown', onDown)
        renderer.domElement.removeEventListener('pointerup', onUp)
        renderer.domElement.removeEventListener('pointermove', onMove)
        scene.traverse((o) => {
          const m = o as T.Mesh
          m.geometry?.dispose?.()
          const mat = m.material as T.Material | T.Material[] | undefined
          ;(Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose())
        })
        walkGroup.traverse((o) => (o as T.Mesh).geometry?.dispose?.())
        walkMat.dispose(); flagTex.dispose()
        sailTex.dispose(); stripeTex.dispose(); rayTex.dispose(); envTex.dispose(); pmrem.dispose(); glowTex.dispose()
        renderer.dispose()
        renderer.domElement.remove()
      }
    })().catch((e) => {
      console.error('[CFO] 3D world failed:', e)
      setFailed(true)
    })

    return () => { disposed = true; cleanup() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deptKey])

  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement && fullRef.current) { fullRef.current = false; setFull(false) } }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && fullRef.current && !document.fullscreenElement) { fullRef.current = false; setFull(false) } }
    document.addEventListener('fullscreenchange', onFs)
    window.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('keydown', onKey) }
  }, [])

  // Keys: arrows / WASD to move (or steer the ship), Space to jump / fly up,
  // Shift or C to fly down, F to switch flying on/off, Enter opens the island,
  // Esc goes back to looking around.
  useEffect(() => {
    if (mode === 'look') return
    const map: Record<string, string> = { ArrowUp: 'f', w: 'f', W: 'f', ArrowDown: 'b', s: 'b', S: 'b', ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ' ': 'u', Shift: 'dn', c: 'dn', C: 'dn' }
    const keys = keysRef.current
    const kd = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (map[e.key]) { keys.add(map[e.key]); e.preventDefault() }
      else if ((e.key === 'f' || e.key === 'F') && modeRef.current === 'walk') { e.preventDefault(); if (!e.repeat) toggleFly() }
      else if (e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
        const i = nearRef.current
        if (i !== null && depts[i]) { e.preventDefault(); router.push(depts[i].href) }
      } else if (e.key === 'Escape') setMode('look')
    }
    const ku = (e: KeyboardEvent) => { if (map[e.key]) keys.delete(map[e.key]) }
    const blur = () => keys.clear()
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      window.removeEventListener('blur', blur)
      keys.clear()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  const pad = (k: string, sym: string, label: string, cls = `pad-${k}`) => (
    <button
      key={k}
      type="button"
      className={cls}
      aria-label={label}
      onPointerDown={(e) => { e.preventDefault(); keysRef.current.add(k) }}
      onPointerUp={() => keysRef.current.delete(k)}
      onPointerLeave={() => keysRef.current.delete(k)}
      onPointerCancel={() => keysRef.current.delete(k)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {sym}
    </button>
  )
  const nearDept = near !== null ? depts[near] : undefined

  return (
    <section ref={sectionRef} className={`world${failed ? ' world-failed' : ''}${full ? ' world-full' : ''}`} aria-label={`${title} — 3D map of your departments`}>
      <div ref={mountRef} className="world-mount" />
      <div className="world-text">
        <h1 className="ph">{title}</h1>
        <p className="cap">{caption}</p>
      </div>
      <div className="world-labels">
        {depts.map((d, i) => (
          <Link
            key={d.key}
            href={d.href}
            ref={(el) => { labelRefs.current[i] = el }}
            className={`world-label${d.alert ? ' alert' : ''}`}
            style={{ ['--c' as string]: d.color }}
          >
            <span className="wl-name">{d.emoji} {d.name}</span>
            <span className="wl-stat"><span className="wl-emoji">{d.emoji} </span>{d.stat}</span>
          </Link>
        ))}
      </div>
      <div ref={bubbleRef} className="world-bubble" aria-live="polite" />
      {!failed && (
        <div className="world-modes">
          <button type="button" className={`world-walk world-ikuzo${full ? ' on' : ''}`} title={full ? 'Exit full screen' : 'Full screen'} onClick={(e) => { e.currentTarget.blur(); goFull(!full) }}>
            {full ? '✕ Exit' : '🏴‍☠️ Ikuzo!'}
          </button>
          <button type="button" className={`world-walk${walking ? ' on' : ''}`} onClick={(e) => { e.currentTarget.blur(); toggleWalk(!walking) }}>
            {walking ? '✕ Stop walking' : '🚶 Walk'}
          </button>
          <button type="button" className={`world-walk${sailing ? ' on' : ''}`} onClick={(e) => { e.currentTarget.blur(); setMode(sailing ? 'look' : 'sail') }}>
            {sailing ? '✕ Stop sailing' : '⛵ Sail'}
          </button>
        </div>
      )}
      {!failed && (
        <div className="world-zoom" aria-label="Zoom">
          <button type="button" aria-label="Zoom in" onClick={(e) => { e.currentTarget.blur(); zoomFn.current(0.8) }}>＋</button>
          <button type="button" aria-label="Zoom out" onClick={(e) => { e.currentTarget.blur(); zoomFn.current(1.25) }}>－</button>
        </div>
      )}
      {walking && nearDept && (
        <Link href={nearDept.href} className="world-enter" style={{ ['--c' as string]: nearDept.color }}>
          Enter {nearDept.emoji} {nearDept.name} <kbd>↵</kbd>
        </Link>
      )}
      {(walking || sailing) && (
        <div className="world-pad" aria-label={walking ? 'Walk controls' : 'Ship controls'}>
          {pad('f', '▲', walking ? 'Walk forward' : 'Faster')}
          {pad('l', '◀', 'Turn left')}
          {pad('r', '▶', 'Turn right')}
          {pad('b', '▼', walking ? 'Walk back' : 'Slower')}
        </div>
      )}
      {walking && (
        <div className="world-act" aria-label="Jump and fly">
          {pad('u', flying ? '⤒' : '⤴', flying ? 'Fly up' : 'Jump', 'act-u')}
          {flying && pad('dn', '⤓', 'Fly down', 'act-dn')}
          <button type="button" className={`act-fly${flying ? ' on' : ''}`} aria-pressed={flying} onClick={(e) => { e.currentTarget.blur(); toggleFly() }}>
            {flying ? '🪂 Land' : '🕊️ Fly'}
          </button>
        </div>
      )}
      <p className="world-hint">
        {walking
          ? flying
            ? '⌨️ Arrows to fly · Space up · Shift down · F to stop flying · Esc to stop'
            : '⌨️ Arrows / WASD to walk · Space to jump · F to fly · Enter opens the island'
          : sailing
            ? '⌨️ ↑ faster · ↓ slower · ← → steer the ship · Esc to stop'
            : full
              ? '🖱️ Drag to look · scroll or pinch to zoom · click an island or crew member'
              : '🖱️ Drag to look around · click an island to open it · click a crew member to say hi'}
      </p>
    </section>
  )
}
