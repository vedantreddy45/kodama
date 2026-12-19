import { crossing } from './bridge'
import * as T from 'three'
import { Batch, grid } from './forest'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { limb } from './cedar'
import { sky } from './fort'
import { spray } from './green'
import { ivyMap } from './understory'
import { surface } from './light'
import { v, rand, tau, pi, sin, cos, abs, smooth, cluster } from './land'
import { pool } from './water'

const poolZ = -80

type Tint = [number, number, number]
const red: Tint = [0.58, 0.14, 0.079],
  oak: Tint = [0.41, 0.314, 0.202],
  tile: Tint = [0.17, 0.224, 0.223],
  iron: Tint = [0.088, 0.1, 0.101],
  bone: Tint = [1, 0.94, 0.77],
  bark: Tint = [0.17, 0.103, 0.058]
export async function sanctuary(scene: T.Scene) {
  const root = new T.Group(),
    submerged = new T.Group()
  root.position.z = poolZ
  scene.add(root)
  root.add(submerged)
  sky(scene)
  const stone = new Batch(surface('RIVERSTONE', 'stone')),
    bed = new Batch(surface('GRAVEL', 'granite'), false),
    waterline = new Batch(surface('SUBMERGED', 'stone'), false)
  const cedar = new Batch(surface('BARK', 'bark'))
  const wood = new Batch(surface('FORT', 'bark'))
  const leaves = new Batch(surface('LEAF', 'soil', spray()), false)
  const ivy = new Batch(surface('LEAF', 'soil', ivyMap()), false)
  const masonry = new Batch(surface('RAMPART', 'granite'))
  // Angular outcrops and rounded river gravel use the same wet, mossy material.
  function rock(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    shade = 0.83,
    batch = stone,
  ) {
    const pebble = batch === bed
    const segments = pebble ? (rx > 0.137 ? 11 : 7) : rx > 1.35 ? 27 : rx > 0.3 ? 17 : 10
    const g = new T.SphereGeometry(1, segments, Math.max(5, Math.ceil(segments * 0.68)))
    const { position: p, uv } = g.attributes
    const phase = rand(0, tau),
      cliff = ry > 1.2
    const shape = (s: number) =>
      Math.sign(s) * Math.pow(abs(s), cliff ? 0.697 : pebble ? 0.872 : 0.797)
    const tint = []
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i)
      const strata = sin(11 * a + 14 * b - 3 * c + phase) * sin(4 * c - 5 * b)
      const d =
        1 +
        (pebble ? 0.056 : 0.125) * cos(3 * a + 5 * b + phase) * sin(5 * c - 3 * a) +
        (cliff ? 0.087 : 0.038) * strata
      p.setXYZ(
        i,
        rx * (shape(a) * d + (cliff ? 0.34 * b : 0.068 * b)),
        ry * (shape(b) * d - 0.09 * abs(a)),
        rz * (d * shape(c) + 0.079 * a),
      )
      uv.setXY(
        i,
        uv.getX(i) * Math.max(0.44, rx * 2.94) + phase,
        uv.getY(i) * Math.max(0.26, ry * 1.47),
      )
      const gain = shade * (0.62 + 0.43 * smooth((b + 0.74) * 0.95)) * (0.93 + 0.073 * strata)
      if (pebble)
        tint.push(
          gain * (1.1 + 0.135 * cos(phase * 6)),
          gain * (1.04 + 0.07 * sin(phase * 5)),
          gain * (0.93 + 0.14 * cos(phase * 2)),
        )
      else tint.push(gain, gain, gain)
    }
    g.computeVertexNormals()
    g.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
    batch.add(g.rotateY(cliff ? 0.13 * sin(phase) : phase).translate(x, y, z))
    if (!pebble && y < ry && z > -11) waterline.add(g)
  }
  function beam(a: T.Vector3, b: T.Vector3, w: number, d: number, color: Tint, batch = wood) {
    const along = b.clone().sub(a),
      l = along.length(),
      mid = a.clone().lerp(b, 0.5)
    const g = new T.BoxGeometry(l, w, d)
    const { position: p, uv, normal: n } = g.attributes
    const tint = [],
      shift = rand(),
      k = rand(0.83, 1.15)
    for (let i = 0; i < p.count; i++) {
      uv.setXY(
        i,
        (n.getX(i) ? p.getZ(i) : p.getX(i)) * 0.7 + shift,
        (n.getY(i) ? p.getZ(i) : p.getY(i)) * 1.35 + shift,
      )
      tint.push(...color.map((x) => x * k))
    }
    g.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
    batch.add(
      g
        .applyQuaternion(new T.Quaternion().setFromUnitVectors(v(1, 0, 0), along.normalize()))
        .translate(mid.x, mid.y, mid.z),
    )
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: Tint,
    batch = wood,
  ) {
    beam(v(x - w * 0.5, y, z), v(x + w * 0.5, y, z), h, d, tint, batch)
  }
  function crown(x: number, y: number, z: number, r: number, count = 7, k = 1) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, tau),
        size = r * rand(0.73, 1.32),
        pitch = rand(-0.34, 0.73),
        dy = r * rand(-0.31, 0.22)
      leaves.add(
        grid(1, 2, (u, t) => {
          const s = size * (u - 0.5)
          return [
            x + s * cos(a) + size * t * sin(a),
            y + dy + size * (pitch * t + 0.2 * sin(t * pi)),
            z + s * sin(a) - size * t * cos(a),
            u,
            t,
            k * (0.49 + 0.58 * t),
          ]
        }),
      )
    }
  }
  function drape(x: number, y: number, z: number, w: number, h: number) {
    ivy.add(
      grid(3, 6, (u, t) => [
        x + w * (u - 0.5) + 0.11 * sin(9 * t + x),
        y - h * t + 0.073 * sin(6 * u),
        z + 0.22 * sin(t * 3) + 0.33 * t,
        u,
        1 - t,
        0.97 - 0.24 * t,
      ]),
    )
  }
  function tree(x: number, y: number, z: number, r: number, h: number) {
    const lean = rand(-1.65, 1.65),
      phase = rand(0, tau)
    cedar.add(
      grid(r > 0.65 ? 23 : 9, 9, (u, t) => {
        const a = u * tau,
          dy = t * t * h
        const w =
          r *
          (1.08 - 0.71 * t * t + 0.09 * sin(7 * a + dy * 0.33 + phase) + 0.62 * Math.exp(-dy / r))
        return [
          x + w * cos(a) + lean * t * t,
          y + dy,
          z - w * sin(a),
          Math.ceil(3.2 * r) * u,
          0.41 * dy,
          1.1 + 0.26 * cos(7 * a + dy * 0.33 + phase),
        ]
      }),
    )
    for (let j = 0; j < 5; j++) {
      const t = rand(0.23, 0.95),
        a = rand(0, tau),
        len = rand(1.2, 4.3)
      const tip = v(x + lean * t + len * cos(a), y + t * h + 0.6, z + len * sin(a))
      if (z > -24)
        limb(
          cedar,
          [
            [x + lean * t, y + t * h, z, r * 0.25],
            [
              x + lean * t + 0.48 * len * cos(a),
              y + t * h + 0.37,
              z + 0.43 * len * sin(a),
              r * 0.113,
            ],
            [tip.x, tip.y, tip.z, 0.019],
          ],
          a,
        )
      crown(tip.x, tip.y, tip.z, rand(1.46, 3.31), z > -24 ? 12 : 4)
    }
  }
  const depth = (x: number, z: number) =>
    -0.573 -
    0.045 * sin(2 * x + z) -
    0.056 * cos(3 * z - x) -
    0.89 * smooth((-z - 3) / 6) +
    0.31 * smooth((-x + 0.26 * z + 0.32) / 2.77)
  bed.add(
    grid(126, 112, (u, t) => {
      const x = 42 * (u - 0.5),
        z = 10 - 34 * t
      return [x, depth(x, z) - 0.065, z, x * 0.42, z * 0.42, 0.49]
    }),
  )
  // A bed of overlapping, partially buried pebbles, with smaller stones in the gaps.
  cluster(438, () => {
    for (let j = 0; j < 44; j++)
      for (let i = 0; i < 42; i++) {
        const x = (i - 20) * 0.232 + rand(-0.106, 0.106),
          z = 1.7 - j * 0.193 + rand(-0.086, 0.086),
          r = rand(0.062, 0.205)
        rock(
          x,
          depth(x, z) - 0.026,
          z,
          r,
          r * rand(0.41, 0.89),
          r * rand(0.68, 1.24),
          rand(0.56, 1.17),
          bed,
        )
      }
    for (let i = 0; i < 660; i++) {
      const x = rand(-3, 4),
        z = rand(-4.9, 1.3),
        r = rand(0.028, 0.11)
      rock(x, depth(x, z) + 0.062, z, r, r * 0.67, r, rand(0.69, 1.18), bed)
    }
  })
  // The gorge wraps behind the camera so the shore can be explored.
  for (let i = 0; i < 68; i++) {
    const a = (i * tau) / 68,
      x = 17 * cos(a),
      z = -7 + 15 * sin(a)
    if (x > 2 && z < -12) continue
    const h = rand(1.6, 4.2)
    rock(x, h * 0.33, z, rand(2.3, 4.4), h, rand(2.3, 4), rand(0.44, 0.86))
    tree(x, -0.8, z, rand(0.36, 1.06), rand(16, 28))
    crown(x, h * 0.91, z + 1, 2.6)
  }
  for (let j = 0; j < 68; j++)
    tree(rand(-24, 22), -1, rand(-46, -24), rand(0.27, 0.78), rand(16, 34))
  // A single inclined rock face keeps the water against the cliff. The lip
  // steps upward to the right, with ledges on both sides of the spillway.
  const cliff = (x: number, y: number) =>
    -20.55 +
    0.28 * (x - 10) +
    0.341 * (11.45 - y) +
    0.61 * sin(x * 1.73 + y * 0.31) +
    0.25 * cos(x * 4.31 - y * 0.69)
  const lip = (x: number) => 11.46 + 0.512 * (x - 11) + 0.406 * sin(2.73 * x)
  stone.add(
    grid(147, 95, (u, t) => {
      const x = 1.91 + u * 19.2 + 2.42 * t + 0.19 * sin(t * 15 + u * 12)
      const y = -1.3 + t * (lip(x) + 1.37)
      const seam = 0.43 * sin(7 * x - 2 * y) * sin(3.41 * x + 0.82 * y)
      const z = cliff(x, y) + seam
      return [x, y, z, x * 0.51, y * 0.58, 0.69 + 0.21 * seam + 0.21 * cos(4 * x + y * 0.31)]
    }),
  )
  for (let j = 0; j < 25; j++) {
    const x = 4.91 + j * 0.61,
      y = lip(x)
    const z = cliff(x, y)
    rock(x, y - 0.32, z - 0.41, 1.38, rand(0.56, 1.4), 1.21, 0.62)
    if (x < 9.1 || x > 12.91) {
      tree(x, y - 0.63, z - 0.37, rand(0.17, 0.56), rand(9, 19))
      crown(x, y + 0.31, z + 0.49, 1.45, 10)
    }
  }
  for (let j = 0; j < 148; j++) {
    const y = rand(0.13, 13),
      x = rand(2.85, 18.21) + 0.23 * y
    if (y > lip(x) || abs(x - (9.32 + y * 0.18)) < 1.69) continue
    const z = cliff(x, y),
      s = rand(0.31, 1.46)
    rock(x, y, z + 0.22, s, s * rand(1.31, 2.32), s * 0.72, rand(0.49, 0.91))
    if (j % 3 !== 0) {
      drape(x, y + s * 1.06, z + s * 0.84, s * 1.31, rand(0.72, 2.77))
      crown(x, y + s, z + s * 0.71, s * 1.05, 5, 1.1)
    }
  }
  for (let i = 0; i < 94; i++) {
    const x = rand(2.31, 16.36),
      z = cliff(x, 0) + rand(0.66, 2.54),
      s = rand(0.22, 1.21)
    if (abs(x - 9.31) < 2.18) continue
    rock(x, s * 0.16, z, s, rand(0.42, 1.31) * s, s, 0.89)
    if (i % 3 === 0) crown(x, 0.66 * s, z, 0.91 * s)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 78; i++) {
      const z = rand(-9, 4),
        x = side * (rand(2.81, 5.3) + Math.max(0, -z) * 0.78)
      const s = rand(0.12, 1.04)
      rock(x, -0.08, z, s, s * 0.71, s)
      if (i % 2 === 1) crown(x, s * 0.39, z, s * 1.09)
    }
  }
  // Match the large cedar at the edge of the clearing during the pan.
  cluster(319, () => {
    tree(-5.39, -0.12, 1.99, 1.03, 24)
    for (let i = 0; i < 9; i++) crown(rand(-5.6, -3.8), 0.32, rand(0.5, 3.3), 1)
  })
  // Shrine ledge and upright cedars on the west bank.
  rock(-8, 0.07, -13.91, 4.74, 2.91, 2.85)
  for (let j = 0; j < 49; j++) {
    const x = rand(-11, -3.81),
      z = rand(-11.84, -9.52),
      s = rand(0.47, 1.27)
    const y = rand(-0.11, 1.49) - (abs(x + 6.27) < 1.52 ? 0.86 : 0)
    rock(x, y, z, s, s * 1.47, s)
    crown(x, y + 1.13 * s, z, s)
    drape(x, y + s, z + 0.72 * s, 0.87, 1.31)
  }
  for (const [x, z, r] of [
    [-10.53, -10, 1.16],
    [-4.49, -14.08, 0.82],
    [-9, -15, 1.03],
    [-3.75, -16.7, 0.47],
    [-11.4, -14, 0.79],
  ]) {
    tree(x, -0.53, z, r, 25)
  }
  const sx = -6.52,
    sz = -14.08,
    sy = 3.69
  for (let i = 0; i < 11; i++) {
    box(
      sx + 0.086 * i,
      sy + 0.67 - i * 0.172,
      sz + 1.1 + i * 0.31,
      2.16,
      0.31,
      0.46,
      [1.26, 1.28, 1.21],
      masonry,
    )
  }
  box(sx, sy + 0.13, sz, 4.6, 0.79, 2.84, bone, masonry)
  box(sx, sy + 0.59, sz, 4.52, 0.21, 3.16, oak)
  box(sx, sy + 1.76, sz - 0.38, 3.13, 2.33, 1.68, bark)
  for (let i = -7; i <= 7; i++) box(sx + i * 0.192, sy + 1.67, sz + 0.51, 0.168, 1.97, 0.13, oak)
  for (const side of [-1, 1]) {
    for (const d of [-1, 1]) {
      box(sx + side * 1.73, sy + 1.85, sz + d * 1.22, 0.216, 2.59, 0.216, red)
      box(sx + side * 1.73, sy + 2.82, sz + d * 1.22, 0.46, 0.21, 0.41, oak)
    }
    const x = sx + side * 1.91,
      z = sz + 2.36
    for (const [y, w, h] of [
      [0, 0.76, 0.17],
      [0.51, 0.25, 0.85],
      [0.93, 0.61, 0.14],
      [1.43, 0.86, 0.14],
      [1.54, 0.58, 0.13],
      [1.67, 0.32, 0.16],
      [1.83, 0.17, 0.19],
    ]) {
      box(x, sy + y, z, w, h, w, [1.34, 1.37, 1.41], masonry)
    }
    for (const s of [-1, 1]) box(x + s * 0.21, sy + 1.2, z, 0.09, 0.41, 0.41, bone, masonry)
    box(x, sy + 1.2, z, 0.37, 0.33, 0.24, [1.41, 0.96, 0.35], masonry)
    for (let j = 0; j < 8; j++) {
      const y = sy + 3.06 + j * 0.14
      box(sx + side * (1.57 - j * 0.196), y, sz, 0.21, 0.17, 2.59, bark)
    }
  }
  // Concave roof with lifted corners, ridgeline, timber fascia and hanging shide.
  for (const side of [-1, 1]) {
    const roof = (u: number, t: number) =>
      v(
        sx + 5.39 * (u - 0.5),
        sy + 3.01 + 1.33 * (1 - t) ** 2 + 0.52 * t * (2 * u - 1) ** 4,
        sz + side * 2.24 * t,
      )
    for (let i = 0; i < 42; i++) {
      const k = rand(0.72, 1.24)
      wood.add(
        grid(3, 11, (u, t) => {
          const p = roof((i + u) / 42, t)
          return [
            p.x,
            p.y + 0.055 * sin(pi * u),
            p.z,
            u * 0.21,
            t * 1.51,
            ...tile.map((a) => a * k),
          ]
        }),
      )
      beam(roof(i / 42, 1), roof((i + 1) / 42, 1), 0.145, 0.18, oak)
    }
    for (let j = 0; j < 12; j++) beam(roof(1, j / 12), roof(1, (j + 1) / 12), 0.17, 0.16, tile)
  }
  box(sx, sy + 4.36, sz, 5.77, 0.22, 0.28, tile)
  box(sx, sy + 2.95, sz + 1.22, 4.79, 0.24, 0.29, oak)
  const rope = (u: number) => v(sx + 3.44 * (u - 0.5), sy + 2.77 - 0.34 * sin(pi * u), sz + 1.37)
  for (let i = 0; i < 32; i++) {
    const p = rope(i / 32)
    beam(p, rope((i + 1) / 32), 0.06, 0.06, [0.83, 0.68, 0.39])
    if (i % 5 === 1) {
      for (let j = 0; j < 3; j++)
        box(p.x + (j % 2) * 0.061, p.y - 0.064 - j * 0.115, p.z, 0.086, 0.138, 0.023, bone)
    }
  }
  // Set the shrine back behind its stone approach.
  for (const part of wood.parts)
    part.translate(-sx, -sy, -sz).scale(0.838, 0.887, 0.86).rotateY(-0.16).translate(sx, sy, sz)
  cluster(907, () => {
    for (let i = 0; i < 17; i++) {
      const q = i / 16
      box(
        sx + 0.44 - 0.44 * q,
        2.04 - q * 0.09,
        sz + 1.2 + q * 2.62,
        2.36,
        1.97 - q * 1.37,
        0.346,
        bone,
        masonry,
      )
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = sx + s * 1.8 + i * 0.14,
          z = sz + 1.74 + i * 0.41
        rock(x, 2.24, z, 0.76, 0.97 - i * 0.078, 0.78)
        drape(x, 3.18 - i * 0.057, z + 0.69, 0.81, 1.62)
      }
    }
    tree(-8.96, 1.38, -9.04, 0.728, 21)
    tree(-8.36, 1.33, -9.89, 0.448, 20)
    tree(-4.24, 1.66, -12.24, 0.474, 23)
    for (let j = 0; j < 23; j++) {
      const x = rand(-3.75, 2.71),
        z = rand(-28, -23.13)
      tree(x, -1, z, rand(0.19, 0.31), rand(17, 26))
    }
  })
  crossing(root, rock, crown, drape)
  for (let j = 0; j < 70; j++) {
    const z = rand(-4.3, -0.82),
      x = -(3.14 - 0.47 * z) + rand(-1.64, 0.82),
      s = rand(0.17, 0.67)
    rock(x, -0.031, z, s, s, s)
    crown(x, s * 0.69, z, s * 1.19, 8, 1.28)
  }
  // Scatter stones over the waterline and thicken the understorey beneath the cedars.
  for (let j = 0; j < 92; j++) {
    const x = rand(11.56, 16.92),
      z = -14.84 + 0.24 * (x - 11) ** 2 + rand(-0.33, 0.34),
      r = rand(0.14, 0.74)
    rock(x, -0.01, z, r, r * 0.88, r * 1.19, 0.67)
    if (j % 5 === 0) crown(x, r * 0.69, z, r * 1.42, 6, 1.43)
  }
  for (let j = 0; j < 96; j++) {
    const x = rand(-4.12, 4.23),
      z = rand(-20.31, -16.22),
      r = rand(0.31, 1.38)
    rock(x, -0.14, z, r, 1.39 * r, r)
    crown(x, 0.91 * r, z, r * 1.82, 6, 1.39)
  }
  for (let j = 0; j < 57; j++) {
    const x = rand(-3.84, 5.45),
      z = rand(-22.41, -19.68),
      r = rand(0.41, 1.92)
    crown(x, rand(1.41, 6.63), z, r * 1.6, 7, 1.37)
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 26; j++) {
      const x = sx + 0.51 + s * rand(1.36, 2.97),
        z = rand(-11.39, -9.14),
        y = rand(2.53, 3.04)
      crown(x, y, z, rand(0.28, 0.88), 9, 1.32)
      drape(x, y, z, rand(0.47, 1.18), rand(0.46, 1.24))
    }
  }
  // A Japanese maple growing out across the ravine.
  cluster(594, () => {
    const stem = v(-4.72, 2.86, -13.11)
    for (let i = 0; i < 5; i++) {
      const bx = rand(-3.81, -1.36),
        by = 4.65 + 0.51 * i
      limb(
        cedar,
        [
          [stem.x, stem.y, stem.z, 0.153],
          [-4.11, 4.78, -13.57, 0.088],
          [bx - 0.93, by - 0.16, -13.12, 0.071],
          [bx, by, -13.61, 0.021],
        ],
        i * 2,
      )
      for (let j = 0; j < 9; j++)
        crown(bx + rand(-1.1, 0.41), by + rand(-0.32, 0.28), -13.6, 0.786, 5, 1.58)
    }
  })
  const banks = [
    [-2.38, -2.55, 0.92, 0.63],
    [-1.97, -2.87, 0.68, 0.44],
    [-1.47, -2.62, 0.46, 0.27],
    [-1.12, -2.41, 0.32, 0.18],
    [-1.73, -1.87, 0.78, 0.54],
    [-0.91, -1.81, 0.63, 0.31],
    [-0.47, -2.01, 0.34, 0.21],
    [0.062, -1.97, 0.25, 0.13],
    [-2.88, -3.52, 0.79, 0.52],
    [-3.56, -4.18, 0.77, 0.49],
    [3.27, -2.42, 0.74, 0.39],
    [3.42, -2.88, 0.54, 0.27],
  ]
  for (const [x, z, r, h] of banks) rock(x, -h * 0.26, z, r, h, r * 0.89, 0.94)
  for (let i = 0; i < 114; i++) {
    const z = rand(-4.53, -1.48),
      x = z * 1.12 + rand(0.33, 2.12),
      r = rand(0.042, 0.25)
    rock(x, 0.03 - r * 0.52, z, r, r * 0.81, r * 1.24, rand(0.68, 1.06))
  }
  // A small apron of slate occupies the lower left of the wide composition.
  cluster(317, () => {
    for (const [x, z, w, h] of [
      [-1.64, -2.11, 0.71, 0.39],
      [-1.23, -2.43, 0.546, 0.39],
      [-0.75, -2.11, 0.47, 0.231],
      [-0.183, -1.98, 0.421, 0.18],
      [0.057, -2.32, 0.19, 0.081],
    ]) {
      rock(x, -0.037, z, w, h, w * 0.838, 0.83)
    }
    for (let i = 0; i < 35; i++) {
      const x = rand(-1.51, 0.033),
        z = rand(-2.71, -1.83),
        r = rand(0.053, 0.23)
      rock(x, -0.054, z, r, r * 0.616, r * 0.86, 0.71)
    }
  })
  cluster(821, () => {
    // Narrow fans of lichen and damp trailing herbs hang in the shaded seams.
    for (let i = 0; i < 69; i++) {
      const y = rand(1.1, 11.26),
        x = (i % 2 ? rand(4.1, 6.96) : rand(11.54, 16.24)) + 0.21 * y
      const z = cliff(x, y) + rand(0.62, 1.19)
      if (y > lip(x)) continue
      drape(x, y, z, rand(0.38, 0.91), rand(0.96, 2.97))
      crown(x, y, z, rand(0.38, 0.83), 6, 1.33)
    }
    for (let j = 0; j < 11; j++) {
      const x = rand(-4.27, -1.67),
        y = rand(4.55, 6.9)
      const top = leaves.parts.length
      crown(x, y, -12.85, rand(0.7, 1.37), 6, 1.41)
      for (const part of leaves.parts.slice(top)) {
        const c = part.attributes.color
        for (let k = 0; k < c.count; k++)
          c.setXYZ(k, c.getX(k) * 2.18, c.getY(k) * 0.697, c.getZ(k) * 0.41)
      }
    }
    // Waterlogged slate and broad leaves at the bottom edge of the shot.
    for (let i = 0; i < 36; i++) {
      const x = rand(-1.81, -0.22),
        z = rand(-2.16, -1.97),
        r = rand(0.032, 0.093)
      const y = 0.117 + 0.102 * -x
      if (x < -1.29) crown(x, y, z, r * 2.41, 3, 0.92)
      else rock(x, 0.057, z, r * 1.36, r * 0.93, r, 0.72)
    }
  })
  // Wind-fallen maple leaves cling to the wet slate. Sample the actual upper
  // surface so their stems touch the rocks even after a change in silhouette.
  const autumn = new Batch(surface('MAPLE'), false)
  cluster(715, () => {
    const bank = stone.parts
      .filter((g) => {
        g.computeBoundingBox()
        const b = g.boundingBox!
        return b.max.z > -3.8 && b.min.z < -1.52 && b.min.x < 0.2 && b.max.x > -2.82
      })
      .map((g) => new T.Mesh(g, stone.mat))
    const hit = new T.Raycaster(v(), v(0, -1, 0))
    for (let j = 0; j < 55; j++) {
      hit.ray.origin.set(rand(-2.49, 0.21), 1.42, rand(-3.13, -1.82))
      const contact = hit.intersectObjects(bank, false)[0]
      if (!contact || contact.point.y < 0.094 || !contact.face || contact.face.normal.y < 0.44)
        continue
      const normal = contact.face.normal,
        center = contact.point.addScaledVector(normal, 0.012)
      const axis = normal
        .clone()
        .cross(v(1, 0, 0))
        .normalize()
      const side = normal.clone().cross(axis)
      const angle = rand(0, tau),
        size = rand(0.044, 0.104),
        hue = rand(0.151, 0.473)
      for (let l = -2; l <= 2; l++) {
        const a = angle + l * 0.77,
          s = size * (1 - 0.12 * abs(l))
        autumn.add(
          grid(2, 5, (u, t) => {
            const w = (u - 0.5) * s * 0.53 * sin(pi * t) ** 0.77
            const p = center
              .clone()
              .addScaledVector(axis, cos(a) * s * t + sin(a) * w)
              .addScaledVector(side, sin(a) * s * t - cos(a) * w)
            p.addScaledVector(normal, s * (0.124 * sin(t * pi) + 0.12 * t * t) + 0.08 * abs(w))
            return [p.x, p.y, p.z, u, t, 0.77 + 0.17 * t, hue, 0.042]
          }),
        )
      }
    }
  })
  autumn.flush(root)
  const fernModel = await new GLTFLoader().loadAsync('./assets/fern.gltf')
  const fern = surface('FERN', 'fern')
  const clusters = [
    [-1.75, 0.25, -2.27, 1.21],
    [-2.21, 0.41, -2.87, 1.86],
    [-1.41, 0.19, -1.95, 0.91],
    [-2.83, 0.33, -3.52, 1.81],
    [3.06, 0.22, -2.39, 1.13],
    [3.23, 0.17, -2.93, 1.03],
    [-5.75, 2.91, -9.37, 1.78],
    [-8.29, 3.14, -10.93, 2.04],
    [-3.77, 2.31, -10.45, 1.81],
  ]
  const fronds = fernModel.scene.children as T.Mesh[]
  const mesh = new T.InstancedMesh(fronds[0].geometry, fern, clusters.length)
  const plant = new T.Object3D()
  clusters.forEach(([x, y, z, k], i) => {
    plant.position.set(x, y, z)
    plant.rotation.set(0.14, rand(0, tau), -0.23)
    plant.scale.setScalar(k)
    plant.updateMatrix()
    mesh.setMatrixAt(i, plant.matrix)
    mesh.setColorAt(i, new T.Color(0.82, 0.99, 0.78))
  })
  root.add(mesh)
  for (const batch of [stone, wood, cedar, leaves, ivy, masonry]) batch.flush(root)
  bed.flush(submerged)
  waterline.flush(submerged)
  return pool(scene, root, submerged)
}
