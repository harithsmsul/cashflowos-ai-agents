'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type * as T from 'three'

// A live 3D world for the Dashboard: a daytime sea with one island per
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
      scene.fog = new THREE.Fog('#CFE4F7', 110, 300)
      const camera = new THREE.PerspectiveCamera(small ? 55 : 42, 1, 0.5, 900)
      camera.position.set(0, small ? 40 : 32, small ? 92 : 78)

      // ── Sky dome (gradient) ─────────────────────────────────────
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(500, 32, 16),
        new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
          uniforms: {
            top: { value: new THREE.Color('#1F5FB8') },
            mid: { value: new THREE.Color('#6FA8E6') },
            low: { value: new THREE.Color('#E3F0FF') },
          },
          vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP;
            void main(){ float h = clamp(vP.y,0.0,1.0);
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
      scene.add(new THREE.HemisphereLight('#CFE6FF', '#2B5E7E', 0.75))
      const sun = new THREE.DirectionalLight('#FFF1D2', 2.4)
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

      // ── Ocean (animated low-poly waves) ─────────────────────────
      const seg = small ? 72 : 130
      const oceanGeo = new THREE.PlaneGeometry(520, 520, seg, seg)
      oceanGeo.rotateX(-Math.PI / 2)
      const oceanPos = oceanGeo.attributes.position as T.BufferAttribute
      const ocean = new THREE.Mesh(
        oceanGeo,
        new THREE.MeshPhysicalMaterial({ color: '#1677B5', roughness: 0.14, metalness: 0.0, clearcoat: 0.9, clearcoatRoughness: 0.18, envMapIntensity: 1.2 }),
      )
      ocean.receiveShadow = !small
      scene.add(ocean)
      const wave = (x: number, z: number, t: number) =>
        Math.sin(x * 0.07 + t * 1.05) * 0.55 + Math.cos(z * 0.06 + t * 0.85) * 0.5 + Math.sin((x + z) * 0.16 + t * 1.8) * 0.16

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
      sunGlow.position.copy(sun.position).normalize().multiplyScalar(420)
      sunGlow.scale.setScalar(150)
      scene.add(sunGlow)

      // Sun sparkle on the water
      const SPK = small ? 120 : 260
      const spkPos = new Float32Array(SPK * 3)
      const spkGeo = new THREE.BufferGeometry()
      spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3))
      const spkMat = new THREE.PointsMaterial({ color: '#FFFFFF', size: 0.55, transparent: true, opacity: 0.9, depthWrite: false })
      const sparkle = new THREE.Points(spkGeo, spkMat)
      const respawn = (k: number) => {
        const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 120
        spkPos[k * 3] = Math.cos(a) * r; spkPos[k * 3 + 2] = Math.sin(a) * r
      }
      for (let k = 0; k < SPK; k++) respawn(k)
      scene.add(sparkle)

      // ── Far mountains + sea stack ───────────────────────────────
      const rockMat = std('#5E7A72')
      const rockMat2 = std('#7C8F86')
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.3
        const r = 175 + (i % 3) * 25
        const h = 14 + ((i * 37) % 22)
        const m = mesh(new THREE.ConeGeometry(18 + (i % 4) * 6, h, 6), i % 2 ? rockMat : rockMat2, Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r)
        m.rotation.y = i
        scene.add(m)
      }
      const stack = mesh(new THREE.CylinderGeometry(4, 7, 26, 7), std('#6E7F6A'), 95, 12, -70)
      scene.add(stack)
      scene.add(mesh(new THREE.SphereGeometry(5.2, 7, 5), std('#4E8A4E'), 95, 25, -70))

      // ── Clouds ──────────────────────────────────────────────────
      const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, emissive: '#DDE8F5', emissiveIntensity: 0.35, flatShading: true })
      const clouds = new THREE.Group()
      for (let i = 0; i < 12; i++) {
        const c = new THREE.Group()
        const n = 4 + (i % 3)
        for (let k = 0; k < n; k++) {
          const s = 3.5 + ((k * 7 + i) % 4)
          const p = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), cloudMat)
          p.position.set(k * 4.2 - n * 2, Math.sin(k * 1.7) * 1.5, Math.cos(k * 2.3) * 2.5)
          c.add(p)
        }
        const a = (i / 12) * Math.PI * 2
        const r = 70 + (i % 4) * 30
        c.position.set(Math.cos(a) * r, 42 + (i % 3) * 9, Math.sin(a) * r)
        c.scale.setScalar(0.8 + (i % 3) * 0.25)
        clouds.add(c)
      }
      scene.add(clouds)

      // ── Islands, one per department ─────────────────────────────
      const n = depts.length
      const updates: ((t: number, dt: number) => void)[] = []
      const foams: { m: T.Mesh; r: number }[] = []
      const islands: { crew?: import('./crew').CrewMember; crewBase?: T.Vector3; group: T.Group; anchor: T.Vector3; spin?: T.Object3D; flag: T.Mesh; pulse?: T.Mesh; beam?: T.Object3D; bob?: T.Object3D; swing?: T.Object3D }[] = []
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
        const r = 36 + (i % 2 ? 6 : 0)
        const group = new THREE.Group()
        group.position.set(Math.cos(a) * r, 0, Math.sin(a) * r)
        group.rotation.y = -a + Math.PI / 2 // landmark faces the middle of the sea
        group.userData.href = d.href

        const grand = buildGrand({ THREE, std, mesh, gold, small }, d.key)
        if (!grand?.replaceBase) {
          const big = grand ? 1.35 : 1
          const base = mesh(new THREE.CylinderGeometry(6.2 * big, 7.2 * big, 1.4, 14), sand, 0, 0, 0)
          group.add(base)
          const hill = mesh(new THREE.SphereGeometry(4.8 * big, 12, 7), i % 2 ? grass : grass2, 0, 0.6, -0.6)
          hill.scale.y = 0.38
          group.add(hill)
          group.add(mesh(new THREE.DodecahedronGeometry(1.4, 0), rockMat2, -4.2 * big, 0.9, -2.4 * big))
          group.add(palm(4.1 * big, -2.2 * big, 4.4))
          if (i % 3 === 0) group.add(palm(-3.3 * big, 2.6 * big, 3.6))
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

        scene.add(group)
        const foam = new THREE.Mesh(
          new THREE.RingGeometry(1, 1.18, 40),
          new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.45, depthWrite: false }),
        )
        foam.rotation.x = -Math.PI / 2
        const fr = d.key === 'employees' ? 3.4 : grand ? (d.key === 'customer' ? 7.0 : 9.2) : 7.2
        foam.scale.setScalar(fr)
        foam.position.set(group.position.x, 0.75, group.position.z)
        scene.add(foam)
        foams.push({ m: foam, r: fr })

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
          scene.add(crew.root)
        }
        islands.push({ group, anchor: new THREE.Vector3(group.position.x, labelY, group.position.z), flag, ...lm, crew: crew ?? undefined, crewBase })
      })

      // ── Rope bridges linking neighbouring islands ────────────────
      const plankMat = std('#9A6A3E')
      const postMat = std('#5A3A22')
      const ropeMat = new THREE.LineBasicMaterial({ color: '#C9A36B' })
      const radiusOf = (k: number) => (depts[k].key === 'customer' ? 7.2 : ['admin', 'content', 'cash_in', 'vault', 'approvals'].includes(depts[k].key) ? 9.0 : depts[k].key === 'employees' ? 3.4 : 6.8)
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
        for (let j = 0; j <= planks; j++) {
          const u = j / planks
          const pt = p0.clone().lerp(p1, u)
          pt.y = 1.15 - Math.sin(u * Math.PI) * 0.7
          const pl = mesh(new THREE.BoxGeometry(2.2, 0.12, 0.5), plankMat, pt.x, pt.y, pt.z)
          pl.rotation.y = yaw + Math.PI / 2
          pl.rotation.z = Math.cos(u * Math.PI) * 0.12 * (dir.x >= 0 ? 1 : -1) * 0
          bridge.add(pl)
          left.push(pt.clone().addScaledVector(side, 1.05).setY(pt.y + 1.0))
          right.push(pt.clone().addScaledVector(side, -1.05).setY(pt.y + 1.0))
          if (j === 0 || j === planks || j % 4 === 0) {
            for (const sgn of [1, -1]) {
              const pp = pt.clone().addScaledVector(side, 1.05 * sgn)
              bridge.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 5), postMat, pp.x, pt.y + 0.5, pp.z))
            }
          }
        }
        bridge.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(left), ropeMat))
        bridge.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(right), ropeMat))
        scene.add(bridge)
      }

      // ── The ship (original design) ──────────────────────────────
      const sailTex = (() => {
        const c = document.createElement('canvas')
        c.width = 256; c.height = 256
        const x = c.getContext('2d')!
        x.fillStyle = '#F3E6C8'; x.fillRect(0, 0, 256, 256)
        x.strokeStyle = 'rgba(150,120,80,.25)'; x.lineWidth = 2
        for (let k = 1; k < 6; k++) { x.beginPath(); x.moveTo(k * 43, 0); x.lineTo(k * 43, 256); x.stroke() }
        x.beginPath(); x.arc(128, 112, 58, 0, Math.PI * 2); x.fillStyle = '#F5B83D'; x.fill()
        x.lineWidth = 8; x.strokeStyle = '#B9822A'; x.stroke()
        x.fillStyle = '#7A4E12'; x.font = 'bold 50px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
        x.fillText('RM', 128, 114)
        x.fillStyle = '#8E2F3A'; x.font = 'bold 26px system-ui, sans-serif'; x.fillText('CASHFLOW', 128, 210)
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
      ship.scale.setScalar(small ? 1.15 : 1.0)
      scene.add(ship)

      // Bow spray particles
      const sprayN = 60
      const sprayGeo = new THREE.BufferGeometry()
      const sprayPos = new Float32Array(sprayN * 3)
      const sprayLife = new Float32Array(sprayN).map(() => Math.random())
      sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3))
      const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: '#FFFFFF', size: 0.35, transparent: true, opacity: 0.85 }))
      scene.add(spray)

      // ── Controls ────────────────────────────────────────────────
      const controls = new OrbitControls(camera, renderer.domElement)
      controls.target.set(0, 3, 0)
      controls.enableDamping = true
      controls.enablePan = false
      controls.enableZoom = false // keep the page's own scrolling
      controls.minPolarAngle = 0.55
      controls.maxPolarAngle = 1.32
      controls.autoRotate = !still
      controls.autoRotateSpeed = 0.35
      if (coarse) {
        controls.enableRotate = false // phones: page scrolls normally, world turns on its own
        renderer.domElement.style.touchAction = 'pan-y'
      }

      // Click/tap an island to open that department.
      const ray = new THREE.Raycaster()
      const ptr = new THREE.Vector2()
      let downAt: [number, number] | null = null
      const onDown = (e: PointerEvent) => { downAt = [e.clientX, e.clientY] }
      const onUp = (e: PointerEvent) => {
        if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return
        const r = renderer.domElement.getBoundingClientRect()
        ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
        ray.setFromCamera(ptr, camera)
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
        const over = ray.intersectObjects(islands.map((s) => s.group), true).length > 0
        renderer.domElement.style.cursor = over ? 'pointer' : 'grab'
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
        const dist = tall ? Math.min(180, 57 / Math.tan(halfH)) : Math.min(150, Math.max(70, 54 / Math.tan(halfH), 40 / Math.tan(halfV)))
        const dir = camera.position.clone().sub(controls.target).normalize()
        if (tall) {
          const az = Math.atan2(dir.x, dir.z)
          const polar = 0.62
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

        // waves
        for (let k = 0; k < oceanPos.count; k++) oceanPos.setY(k, wave(oceanPos.getX(k), oceanPos.getZ(k), t))
        oceanPos.needsUpdate = true
        oceanGeo.computeVertexNormals()

        // ship sails a loop between the islands
        const sa = t * 0.07
        const sr = 19
        const sx = Math.cos(sa) * sr, sz = Math.sin(sa) * sr
        ship.position.set(sx, wave(sx, sz, t) + 0.15, sz)
        ship.rotation.set(Math.sin(t * 1.3) * 0.05, -sa - Math.PI / 2, Math.sin(t * 0.9) * 0.06)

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
          animateCrew(s.crew, t, i, !!depts[i].alert)
        })
        updates.forEach((u) => u(t, dt))
        foams.forEach((f, i) => {
          const k = (Math.sin(t * 1.2 + i) + 1) / 2
          f.m.scale.setScalar(f.r * (1 + k * 0.06))
          ;(f.m.material as T.MeshBasicMaterial).opacity = 0.25 + k * 0.3
        })
        for (let k = 0; k < SPK; k++) {
          if (Math.random() < 0.04) respawn(k)
          spkPos[k * 3 + 1] = wave(spkPos[k * 3], spkPos[k * 3 + 2], t) + 0.08
        }
        spkGeo.attributes.position.needsUpdate = true
        spkMat.opacity = 0.65 + Math.sin(t * 7) * 0.25
        clouds.rotation.y = t * 0.01

        controls.update()
        renderer.render(scene, camera)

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
        sailTex.dispose(); stripeTex.dispose(); envTex.dispose(); pmrem.dispose(); glowTex.dispose()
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

  return (
    <section className={`world${failed ? ' world-failed' : ''}`} aria-label={`${title} — 3D map of your departments`}>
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
      <p className="world-hint">🖱️ Drag to look around · click an island to open it</p>
    </section>
  )
}
