import { Canopy } from './canopy'
import { clearingRoots } from './roots'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { surface } from './light'
import {
  path,
  cluster,
  ground,
  point,
  clamp,
  smooth,
  rand,
  tau,
  sin,
  cos,
  abs,
  hypot,
  shadow,
  base,
  canvas,
  texture,
} from './land'

export class Batch {
  parts: T.BufferGeometry[] = []
  constructor(
    public mat: T.Material,
    public cast = true,
  ) {}
  add(g: T.BufferGeometry, brightness = 1) {
    const pos = g.getAttribute('position')
    if (!g.hasAttribute('color'))
      g.setAttribute(
        'color',
        new T.BufferAttribute(new Float32Array(pos.count * 3).fill(brightness), 3),
      )
    this.parts.push(g)
  }
  flush(scene: T.Object3D) {
    if (!this.parts.length) return
    const geometry = mergeGeometries(this.parts)
    const mesh = new T.Mesh(geometry, this.mat)
    mesh.castShadow = this.cast
    scene.add(mesh)
    this.parts = []
  }
}
export function grid(nx: number, ny: number, fn: (u: number, v: number) => number[]) {
  const geo = new T.BufferGeometry(),
    pos = [],
    uv = [],
    col = [],
    indices = []
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const [x, y, z, a, b, r = 1, g = r, c = r] = fn(i / nx, j / ny)
      pos.push(x, y, z)
      uv.push(a, b)
      col.push(r, g, c)
      const k = j * (nx + 1) + i
      if (i * j) indices.push(k - nx - 2, k - nx - 1, k - 1, k - 1, k - nx - 1, k)
    }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function forest(scene: T.Group) {
  const bed = grid(240, 320, (u, w) => {
    const x = (u - 0.5) * 26,
      z = 7 - w * 36
    return [x, ground(x, z), z, x * 0.38, -z * 0.38, clamp((1.36 - abs(x - path(z))) * 1.5)]
  })
  scene.add(new T.Mesh(bed, surface('TERRAIN', 'floor')))
  const stone = new Batch(surface('ROCK', 'stone')),
    steps = new Batch(surface('STEP', 'granite'))
  const bark = new Batch(surface('BARK', 'bark')),
    distant = new Batch(bark.mat, false)
  const plaster = new Batch(surface('LANTERN', 'granite'))
  function block(
    batch: Batch,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    angle: number,
    rough: number,
  ) {
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(h * 0.24, 0.067))
    const p = g.getAttribute('position'),
      uv = g.getAttribute('uv')
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i)
      const warp = rough * sin(11 * a + c * 8) * cos(b * 11 - c * 4 + a * 3)
      p.setXYZ(i, a + warp * 0.6, b + warp * 0.45, c + warp)
      uv.setXY(i, (a + c * 0.37) * 0.84 + z * 0.37, (b - c) * 0.84 + x * 0.69)
    }
    g.computeVertexNormals()
    batch.add(
      g
        .rotateY(angle)
        .translate(x, y, z)
        .setIndex(Array.from({ length: p.count }, (_, i) => i)),
      rand(0.86, 1.14),
    )
  }
  // The steps have a gentle grade. The walking camera follows a smoothed envelope.
  for (const s of [2.11, 2.8, 3.58, 4.72, 5.41, 8.8, 9.55, 10.2, 14.4, 15, 15.5, 16, 16.6]) {
    const z = -s,
      x = path(z),
      w = rand(1.15, 1.8) + 1.78 * smooth((s - 11) / 5.6)
    const angle = rand(-0.21, 0.21) * (s < 14 ? 1 : 0.23)
    block(steps, w, 0.21, 0.54, x + rand(-0.18, 0.18), base(z) - 0.04, z, angle, 0.083)
    shadow(x, z + 0.32, w * 0.72, 0.37, 0.9)
  }
  // Continue the original granite treads through both bends. Their width
  // opens gradually to meet the masonry flight below the outer gate.
  cluster(9418, () => {
    for (const s of [6, 6.56, 7.12, 7.68, 8.24, 10.8, 11.4, 12, 12.6, 13.2, 13.8]) {
      const z = -s,
        x = path(z)
      const wide = smooth((s - 11) / 5.6)
      const w = 1.49 + 1.78 * wide + rand(-0.12, 0.12)
      const angle = rand(-0.067, 0.067)
      block(steps, w, 0.28, 0.55, x, base(z) - 0.061, z, angle, 0.059)
      shadow(x, z + 0.3, w * 0.72, 0.37, 0.9)
    }
  })
  function boulder(x: number, z: number, r: number) {
    const y = ground(x, z),
      h = r * rand(0.58, 1.23)
    const g = new T.IcosahedronGeometry(1, r > 0.55 ? 3 : r > 0.2 ? 1 : 0)
    const p = g.getAttribute('position'),
      uv = g.getAttribute('uv')
    const f = rand(0, 15)
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i)
      const m =
        1 +
        0.16 * cos(a * 4 + c * 2 + f) * sin(b * 6 + c * 4) +
        0.068 * sin(11 * a + b * 8) * sin(c * 8)
      p.setXYZ(i, r * m * a, h * Math.min(0.82, m * b), r * m * c * 0.9)
      uv.setXY(i, r * (a + 0.51 * c + 0.1 * b), r * (b - 0.71 * c) + f)
    }
    g.computeVertexNormals()
    // Project each face along its dominant axis, avoiding stretching on vertical walls.
    const normals = g.getAttribute('normal')
    for (let i = 0; i < p.count; i++) {
      const a = abs(normals.getX(i)),
        b = abs(normals.getY(i)),
        c = abs(normals.getZ(i))
      uv.setXY(i, a > b && a > c ? p.getZ(i) : p.getX(i), b > a && b > c ? p.getZ(i) : p.getY(i))
    }
    if (z < -19 && abs(x) < 5) {
      rand()
      return
    }
    stone.add(
      g
        .rotateY(f)
        .translate(x, y - r * 0.16, z)
        .setIndex(Array.from({ length: p.count }, (_, i) => i)),
      rand(0.61, 1.12),
    )
    shadow(x, z, r * 1.65, r * 1.36)
  }
  for (let i = 0; i < 440; i++) {
    const x = rand(-10, 10),
      z = rand(-23, 5),
      d = abs(x - path(z))
    if (d < 1.46 || (x > 1.4 && x < 6.6 && z > -9 && z < -2)) continue
    boulder(x, z, Math.min(d * 0.47, rand(0.19, 1.25)))
  }
  for (let i = 0; i < 620; i++) {
    const z = rand(-19, 3),
      d = rand(-1.54, 1.54)
    boulder(path(z) + d, z, rand(0.02, 0.079) * (abs(d) > 0.83 ? 1.75 : 0.55))
  }
  boulder(1.55, -4.52, 0.59)
  boulder(0.65, -4.62, 0.28)
  boulder(2.55, -3.56, 0.46)
  boulder(-2.15, -2.9, 0.42)
  boulder(-2.6, -6.8, 0.7)
  // Toro built in local space so the entire stone structure leans as a unit.
  const lights: T.Mesh[] = []
  const ember = surface('EMBER')
  const ctx = canvas(128),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [t, a] of [
    [0, 1],
    [0.14, 0.62],
    [0.44, 0.18],
    [1, 0],
  ])
    g.addColorStop(t, 'rgba(255,153,49,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const aura = new T.SpriteMaterial({
    map: texture(ctx),
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  function lantern(x: number, z: number, tilt: number, yaw: number, scale: number) {
    const local = new T.Group()
    function piece(w: number, h: number, y: number, d = w, ox = 0, oz = 0, batch = plaster) {
      block(batch, w, h, d, ox, y, oz, 0, 0.017)
    }
    piece(0.62, 0.24, 0.02)
    piece(0.45, 0.13, 0.2)
    piece(0.364, 0.54, 0.46)
    piece(0.48, 0.11, 0.73)
    piece(0.54, 0.09, 0.81)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) piece(0.137, 0.38, 1, 0.137, 0.165 * a, 0.165 * b)
    piece(0.55, 0.09, 1.21)
    piece(0.83, 0.1, 1.285, 0.76, 0, 0, stone)
    piece(0.58, 0.105, 1.375)
    piece(0.393, 0.088, 1.46)
    piece(0.173, 0.086, 1.53)
    plaster.add(new T.SphereGeometry(0.108, 13, 10).translate(0, 1.63, 0))
    plaster.flush(local)
    stone.flush(local)
    local.position.copy(point(x, z, -0.12))
    local.rotation.set(0, yaw, tilt, 'YXZ')
    local.scale.setScalar(scale)
    scene.add(local)
    shadow(x, z, 0.84, 0.65)
    const flame = new T.Mesh(new T.SphereGeometry(0.066, 12, 8), ember)
    const halo = new T.Sprite(aura)
    halo.scale.set(1.18, 0.91, 1)
    flame.add(halo)
    flame.position.y = 0.966
    local.add(flame)
    flame.visible = false
    lights.push(flame)
  }
  stone.flush(scene)
  steps.flush(scene)
  lantern(1.016, -5.35, 0.29, -0.31, 1.04)
  lantern(-2.15, -12, -0.12, 0.74, 0.73)
  lantern(path(-17.5) + 1.1, -17.5, 0.14, -0.43, 0.78)
  const crowns = new Canopy()
  // Fluted trunks, with a varying silhouette and branching buttresses.
  function cedar(x: number, z: number, r: number, hero = false) {
    const close = hero || (abs(x) < 7 && z > -21 && z < 3)
    const batch = close ? bark : distant
    const y = ground(x, z) - 0.38 * r - 0.11,
      phase = rand(0, tau)
    const dx = rand(-0.8, 0.8),
      dz = rand(-0.8, 0.8),
      h = rand(16, 28)
    const trunk = grid(hero ? 210 : close ? 48 : 10, hero ? 62 : close ? 18 : 6, (u, t) => {
      const a = tau * u,
        b = h * t * t
      const flute =
        0.13 * cos(9 * a + phase + b * 0.33) +
        0.081 * sin(23 * a - b * 0.63) +
        0.03 * sin(58 * a + b * 0.4) +
        0.055 * sin(5 * a + b * 0.45)
      const radius =
        r * (1 - 0.39 * t * t + flute + 0.48 * Math.exp(-b / r) * (1 + sin(a * 7 + phase) * 0.61))
      const taper = 1 - 0.987 * smooth((b / h - 0.58) / 0.42)
      return [
        x + radius * taper * cos(a) + dx * t * t,
        y + b,
        z - radius * taper * sin(a) + dz * t * t,
        u * Math.ceil(4.6 * r),
        b * 0.315 + phase,
        0.67 + 0.48 * smooth(b / r) + flute * 1.62,
      ]
    })
    if (z > -19.6 || abs(x) > 7.3) {
      batch.add(trunk)
      crowns.add(x, y, z, dx, dz, h, r)
    }
    shadow(x, z, 2.6 * r, 2.6 * r)
    if (!close || r < 0.46 || z < -19.6) return
    function root(a: number, length: number, width: number, fork = 0) {
      if (hero && cos(a) > 0.25 && sin(a) > -0.25) return
      const points: T.Vector3[] = []
      for (let i = 0; i <= 10; i++) {
        const u = i / 10,
          s = 0.56 * r + length * u,
          angle = a + (hero ? 0.18 : 0.11) * sin(7 * u + phase + a * 7) + fork * u * u
        const px = x + s * cos(angle),
          pz = z + s * sin(angle)
        points.push(
          point(
            px,
            pz,
            r * 1.13 * expDecay(u) + (hero ? 0.014 : -0.04) * u + 0.055 * sin(u * 10 + a * 6) * u,
          ),
        )
        if (!(i % 2)) shadow(px, pz, width * 1.63 * (1.22 - u), width * 1.63 * (1.22 - u), 0.68)
      }
      const curve = new T.CatmullRomCurve3(points)
      const n = hero ? 36 : 10,
        frames = curve.computeFrenetFrames(n, false)
      batch.add(
        grid(hero ? 21 : 7, n, (u, t) => {
          const k = Math.round(t * n),
            p = curve.getPointAt(t)
          const w = width * (1.02 - t) ** 0.91 * (1 + 0.11 * sin(u * tau * 6 + t * 4))
          p.addScaledVector(frames.normals[k], cos(tau * u) * w).addScaledVector(
            frames.binormals[k],
            sin(tau * u) * w,
          )
          return [p.x, p.y, p.z, u * width * 2.6, t * length * 0.46, 0.91]
        }),
      )
    }
    for (let j = 0; j < 10; j++) {
      const a = (tau * j) / 10 + phase
      const len = Math.min(r * rand(1.55, 3.7), hypot(x - path(z), 0) - r * 0.47)
      if (len < 0.3) continue
      root(a, len, rand(0.27, 0.57) * r)
      if (hero) root(a, len * 1.11, r * 0.19, rand(-0.49, 0.52))
    }
    if (hero) clearingRoots(batch)
  }
  cedar(-4.11, -5.32, 1.34, true)
  cedar(1.34, -10.5, 0.77)
  cedar(-3.4, -10, 0.59)
  cedar(7.75, -8.3, 0.87)
  cedar(4.56, -2.4, 1.04)
  cedar(-3.95, 0.75, 0.72)
  for (let i = 0; i < 640; i++) {
    const x = rand(-24, 24),
      z = rand(-37, 21)
    if (abs(x - path(z)) < 2.04 && z > -21 && z < 4) continue
    if (x > -6 && x < 7.15 && z > -12 && z < 3) continue
    cedar(x, z, rand(0.18, 0.66))
  }
  bark.flush(scene)
  distant.flush(scene)
  cluster(1901, () => crowns.flush(scene))
  return (seconds: number, night: number) => {
    lights.forEach((light, i) => {
      const a = Math.max(night, smooth((seconds - [4.73, 8.44, 12.71][i]) / 0.4))
      light.visible = a > 0.01
      light.scale.set(a * 0.66, a * (1 + 0.09 * sin(seconds * 6 + i)), a * 0.66)
    })
  }
}
function expDecay(u: number) {
  return Math.exp(-u * 7)
}
