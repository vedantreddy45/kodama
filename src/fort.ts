import { Canopy } from './canopy'
import { oldCedar, limb as growLimb } from './cedar'
import { keepRoots } from './roots'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Batch, grid } from './forest'
import { ivyMap } from './understory'
import { spray } from './green'
import { surface, night, time } from './light'
import {
  ascent,
  trailHeight,
  base,
  point,
  ground,
  cluster,
  rand,
  cos,
  sin,
  tau,
  v,
  abs,
  canvas,
  texture,
} from './land'

type Tint = [number, number, number]
const beam: Tint = [0.29, 0.169, 0.097],
  tile: Tint = [0.162, 0.19, 0.216],
  plaster: Tint = [0.98, 0.87, 0.715],
  iron: Tint = [0.09, 0.076, 0.075],
  red: Tint = [0.61, 0.143, 0.058]

export function fortress(scene: T.Scene) {
  const court = new T.Group()
  scene.add(court)
  const wood = new Batch(surface('FORT', 'bark')),
    stone = new Batch(surface('RAMPART', 'stone')),
    granite = new Batch(surface('STEP', 'granite'))
  const leaves = new Batch(surface('LEAF', 'soil', spray()), false)
  let vines: Batch
  const canopy = new Batch(surface('CEDAR', 'bark'))
  // Keep each building in its own local axes, then merge by material.
  let axes = new T.Matrix4()
  function local(x = 0, y = 0, z = 0, yaw = 0) {
    axes = new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z)
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: Tint,
    roll = 0,
    tilt = 0,
    batch = wood,
  ) {
    const worn = batch === granite
    const g = worn ? new RoundedBoxGeometry(w, h, d, 2, 0.036) : new T.BoxGeometry(w, h, d)
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    const p = g.attributes.position,
      n = g.attributes.normal,
      uv = g.attributes.uv
    const colors = []
    const shift = rand(),
      gain = rand(0.86, 1.12)
    const scale = batch === granite ? 0.68 + 0.4 * sin(z * 4.11) : 1
    const offset = batch === granite ? z * 0.27 : 0
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i)
      if (worn) {
        const wear = sin(a * 8.15 + z * 3 + x) * cos(c * 9 + b * 12 + x * 1.8)
        p.setXYZ(i, a + 0.008 * wear, b + 0.009 * wear, c + 0.012 * wear)
      }
      uv.setXY(
        i,
        (abs(n.getX(i)) > 0.7 ? c : a) * 0.56 * scale + shift,
        (abs(n.getY(i)) > 0.7 ? c : b) * 0.58 * scale + shift + offset,
      )
      colors.push(...tint.map((k) => k * gain))
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    batch.add(g.rotateZ(roll).rotateX(tilt).translate(x, y, z).applyMatrix4(axes))
  }
  function block(x: number, y: number, z: number, w: number, h: number, d: number, shade = 1) {
    box(x, y, z, w, h, d, [shade, shade, shade], rand(-0.025, 0.025), rand(-0.034, 0.034), stone)
  }
  function limb(points: T.Vector3[], r: number, end: number) {
    const seed = points[0].x * 0.81 + points[0].z * 0.38
    growLimb(
      canopy,
      points.map((p, i) => [p.x, p.y, p.z, r + ((end - r) * i) / (points.length - 1)]),
      seed,
    )
  }
  function crown(x: number, y: number, z: number, r: number, num: number) {
    for (let i = 0; i < num; i++) {
      const a = rand(0, tau),
        l = rand(-0.45, 0.77),
        s = r * rand(0.68, 1.39),
        h = rand(-0.24, 0.23) * r
      leaves.add(
        grid(1, 2, (u, t) => {
          const dx = (u - 0.5) * s
          return [
            x + dx * cos(a) + t * s * sin(a),
            y + h + t * s * l + 0.14 * s * sin(t * 3.14),
            z + dx * sin(a) - t * s * cos(a),
            u,
            t,
            0.5 + t * 0.5,
          ]
        }),
      )
    }
  }
  // An embankment with offset courses, battered sides and missing corner stones.
  function rampart(x: number, z: number, w: number, d: number, top: number, yaw: number) {
    local(x, 0, z, yaw)
    const courses = Math.ceil((top - 2) / 0.74)
    for (let i = 0; i < courses; i++) {
      const y = top - 0.74 * (i + 0.5),
        spread = i * 0.193
      const a = w / 2 + spread,
        b = d / 2 + spread
      for (let j = 0; j < 2; j++) {
        const half = j ? b : a
        for (const sign of [-1, 1]) {
          if (!j && sign < 0) continue
          let start = -half
          while (start < half - 0.1) {
            let width = rand(0.79, 1.75)
            if (start + width > half - 0.5) width = half - start
            const center = start + width * 0.5,
              edge = (j ? a : b) * sign + rand(-0.08, 0.08)
            if (!j && sign === 1 && w === 14 && Math.abs(center + 3.22) + i * 0.57 < 2.12) {
              start += width
              continue
            }
            block(
              j ? edge : center,
              y,
              j ? center : edge,
              j ? 1 : width - 0.015,
              0.735,
              j ? width - 0.015 : 1,
              rand(0.84, 1.32),
            )
            start += width
          }
        }
      }
    }
    block(0, top - 0.52, 0, w, 1, d, 0.82)
  }
  rampart(1, -43, 14, 10, 10.75, 0.32)
  rampart(-9.8, -38, 7, 7, 8.37, 0.16)
  rampart(10.9, -46, 7, 8, 8.1, 0.28)
  // Curved hips, layered fascia and individual barrel tiles. A gap in the eaves exposes broken rafters.
  function roof(y: number, w: number, d: number, damaged: boolean) {
    for (let face = 0; face < 4; face++) {
      const side = face % 2,
        half = (side ? d : w) * 0.5 + 0.86,
        deep = (side ? w : d) * 0.5 + 0.86
      const sign = face < 2 ? 1 : -1
      const pt = (u: number, t: number, offset = 0) => {
        const span = half - t * (Math.min(half, deep) - 0.42)
        const x = u * span,
          z = deep * (1 - t)
        const rise =
          y +
          offset -
          (damaged && face === 0 ? 0.82 * Math.max(0, u + 0.04) * (1 - t) : 0) +
          0.48 * Math.pow(abs(u), 4) * (1 - t) +
          t * 0.95 +
          t * t * 1.02
        return v((side ? z : x) * sign, rise, (side ? -x : z) * sign)
      }
      const count = Math.ceil(half * 10)
      for (let i = 0; i < count; i++) {
        const a = (i / count) * 2 - 1,
          b = ((i + 1) / count) * 2 - 1
        const broken =
          damaged &&
          ((face === 0 && (a > -0.16 || (a < -0.72 && y < 5))) || (face === 1 && a > 0.03))
        const lost = broken ? rand(0.39, 0.93) : 0
        const segment = grid(2, 6, (u, t) => {
          const p = pt(a + (b - a) * u, lost + t * (1 - lost), 0.048 * sin(u * Math.PI))
          const k = (u === 0.5 ? 1 : 0.65) * (0.8 + 0.2 * t)
          return [p.x, p.y, p.z, u * 0.19, t * 1.5, ...tile.map((c) => c * k)]
        })
        wood.add(segment.applyMatrix4(axes))
        const f = pt((a + b) * 0.5, 0)
        if (!broken) {
          box(
            f.x,
            f.y - 0.105,
            f.z,
            side ? 0.13 : (2 * half) / count + 0.04,
            0.225,
            side ? (2 * half) / count + 0.04 : 0.13,
            tile,
          )
          box(
            f.x,
            f.y - 0.24,
            f.z,
            side ? 0.12 : (2 * half) / count + 0.05,
            0.08,
            side ? (2 * half) / count + 0.05 : 0.12,
            beam,
          )
        }
        if (i % 2 === 0) {
          box(
            f.x * 0.92,
            f.y - 0.245,
            f.z * 0.92,
            side ? 1.3 : 0.118,
            0.135,
            side ? 0.118 : broken ? rand(0.5, 1.92) : 1.18,
            beam,
            0,
            broken ? rand(-0.5, 0.5) : 0,
          )
        }
      }
    }
    box(0, y + 2, 0, Math.max(0.82, w - d + 0.95), 0.19, 0.34, tile)
  }
  function storey(y: number, w: number, d: number, damaged = false) {
    box(0, y + 1.02, -d * 0.23, w - 0.22, 2.05, d * 0.41, iron)
    box(0, y + 2.12, 0, w - 0.1, 0.21, d - 0.13, beam)
    for (let i = 0; i < 5; i++)
      box((i - 2) * w * 0.19, y + 1.13, d * 0.11, 0.16, 2.39, 0.17, beam, rand(-0.14, 0.14))
    box(0, y, 0, w + 0.33, 0.22, d + 0.38, beam)
    for (const sign of [-1, 1]) {
      for (let face = 0; face < 2; face++) {
        const width = face ? d : w,
          depth = (face ? w : d) * 0.5
        const count = Math.round(width / 1.43)
        for (let i = 0; i < count; i++) {
          const k = width / count,
            x = (i + 0.5) * k - width * 0.5
          const broken =
            damaged && sign === 1 && (!face ? x > -0.15 * w || (i === 0 && y < 3) : x > 0)
          function panel(
            at: number,
            y0: number,
            z: number,
            sx: number,
            sy: number,
            sz: number,
            c: Tint,
          ) {
            box(
              face ? z * sign : at,
              y + y0,
              face ? at : z * sign,
              face ? sz : sx,
              sy,
              face ? sx : sz,
              c,
            )
          }
          panel(x - k * 0.5, 1.18, depth + 0.03, 0.116, 2.43, 0.138, beam)
          if (broken) {
            if (!face) {
              box(x, y + 1.14, depth - 0.36, 0.14, 2.63, 0.16, beam, rand(-0.79, 0.79))
              box(
                x,
                y + rand(0.18, 0.61),
                depth + 0.12,
                k * 1.29,
                0.14,
                0.17,
                beam,
                rand(-0.48, 0.48),
              )
              if (i % 2) box(x - 0.31, y + 1.88, depth - 0.12, 0.18, 1.12, 0.15, beam, 0.49)
            }
            continue
          }
          panel(x, 1.11, depth, k, 2.14, 0.17, plaster)
          if (i % 3 !== 0) {
            panel(x, 1.29, depth + 0.106, k * 0.57, 0.81, 0.058, iron)
            for (let j = -2; j <= 2; j++)
              panel(x + j * k * 0.111, 1.29, depth + 0.15, 0.041, 0.89, 0.062, beam)
            panel(x, 0.858, depth + 0.16, k * 0.68, 0.082, 0.18, beam)
          }
          for (let j = 0; j < 3; j++)
            panel(x + ((j - 1) * k) / 3, 2.05, depth + 0.26, 0.126, 0.19, 0.74, beam)
        }
      }
    }
    roof(y + 2.45, w, d, damaged)
  }
  function gable(x: number, y: number, z: number, w: number) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 26; i++) {
        const t = i / 26,
          h = (1 - t) * 1.53 + 0.1
        box(x + side * t * w, y + h * 0.5, z, w / 26 + 0.01, h, 0.18, plaster)
      }
      const theta = -side * Math.atan(1.53 / w)
      box(
        x + side * w * 0.5,
        y + 0.87,
        z + 0.07,
        Math.hypot(w, 1.53) + 0.4,
        0.22,
        0.64,
        tile,
        theta,
      )
      box(x + side * w * 0.5, y + 0.68, z + 0.23, Math.hypot(w, 1.53), 0.095, 0.22, beam, theta)
    }
    box(x, y + 0.71, z + 0.14, 0.15, 1.51, 0.18, beam)
  }
  local(1, 10.75, -43, 0.32)
  storey(0.02, 12.4, 8.85, true)
  storey(3, 9.72, 7.2, true)
  storey(5.94, 6.84, 5.48, true)
  gable(-2.65, 2.73, 4.15, 2.38)
  gable(-1.72, 5.71, 3.62, 1.72)
  gable(0, 8.64, 2.32, 2.34)
  local(-9.8, 8.37, -38, 0.16)
  storey(0, 5.6, 4.5, true)
  local(10.9, 8.1, -46, 0.28)
  storey(0, 5.6, 4.7)
  local()
  // Great cedar split through the eastern side. The long roots trace the corner to the rubble.
  oldCedar(canopy, crown)
  keepRoots(canopy)
  // Shadowed masonry set back behind the break in the curtain wall.
  local(1, 0, -43, 0.32)
  for (let k = 0; k < 4; k++) block(-3.35, 10.29 - 0.74 * k, 4.19, 4.84, 0.76, 1.18, 0.7)
  local()
  // Leave room for an outer court between the torii and the damaged keep.
  const setback = 7.8
  const citadel = new T.Group()
  for (const batch of [wood, stone, leaves, canopy]) batch.flush(citadel)
  citadel.position.z = -setback
  court.add(citadel)
  // Approaches to the breached outer gate.
  stone.add(
    grid(84, 86, (u, t) => {
      const x = (u - 0.5) * 44,
        z = -26 - t * 28
      return [x, ground(x, z) - 0.1, z, x * 0.38, -z * 0.38, 0.97]
    }),
  )
  for (let i = 0; i < 17; i++) {
    const z = -16.75 - i * 0.38
    block(0, base(z) - 0.046, z, 3.28, 0.39, 0.45, 1.26)
    for (const s of [-1, 1]) block(s * 1.86, base(z) + 0.016, z, 0.48, 0.65, 0.43, 1.31)
  }
  const { foot, top, landing, steps, gate } = ascent
  const tread = (top - foot) / steps
  const rise = (landing - base(-foot)) / steps
  const slope = Math.atan2(rise, tread)
  for (let i = 0; i < 13; i++) {
    const z = -23 - i
    const surfaceY = i === 0 ? base(z) + 0.06 : trailHeight(z + 0.5)
    const bottom = base(z) - 0.36
    for (let j = -2; j <= 2; j++)
      block(j * 0.94, (bottom + surfaceY) / 2, z, 0.94, surfaceY - bottom, 1.02, rand(0.9, 1.33))
  }
  const rail: Tint = [0.39, 0.088, 0.042]
  const brass: Tint = [1.19, 0.79, 0.28]
  for (const sign of [-1, 1]) {
    const x = sign * 2.15
    block(x, 3, -21.9, 1.25, 1.31, 1.32)
    box(x, 5.52, -21.9, 0.83, 5.48, 0.79, [0.412, 0.106, 0.055], sign * 0.039)
    box(x, 7.31, -21.91, 1.27, 0.42, 1.25, beam)
    box(x, 6.96, -21.91, 1.05, 0.3, 1.04, iron)
    for (let i = 0; i < 6; i++) box(x, 3.74 + i * 0.56, -21.49, 0.13, 0.13, 0.11, iron, 0.74)
    const spans = 5
    const railLength = (top - foot) / spans
    for (let i = 0; i <= spans; i++) {
      const z = -foot - i * railLength
      const y = trailHeight(z)
      box(2.19 * sign, y + 0.68, z, 0.19, 1.34, 0.19, rail)
      box(2.19 * sign, y + 1.36, z, 0.26, 0.15, 0.26, iron)
      if (i < spans)
        for (const b of [0.68, 1.17])
          box(
            2.19 * sign,
            trailHeight(z - railLength / 2) + b,
            z - railLength / 2,
            0.14,
            0.13,
            railLength / cos(slope) + 0.04,
            rail,
            0,
            slope,
          )
    }
    box(sign * 2.19, base(-foot) + 1.25, -foot, 0.22, 0.07, 0.22, brass)
    for (let i = 0; i < 90; i++) {
      const z = rand(-37, -18),
        x = rand(2.85, 14) * sign
      const r = rand(0.33, 1.36)
      block(x, ground(x, z) - 0.05, z, r * 1.3, r, r, rand(0.66, 1.27))
      crown(x, ground(x, z) + r * 0.28, z, r * 1.35, 5)
    }
  }
  box(0, 7.78, -21.9, 7.7, 0.52, 0.9, red, -0.034)
  box(0, 8.22, -21.9, 8.2, 0.41, 1.34, tile, -0.034)
  // The landing bridges the battered wall. Keep the walking surface level despite the rubble below.
  block(0, landing - 0.63, -37, 5.46, 1.05, 4.24, 1.04)
  for (const side of [-1, 1]) {
    const span = (top - foot) / 11
    for (let i = 0; i < 11; i++) {
      const z = -foot - (i + 0.5) * span
      block(2.36 * side, trailHeight(z) - 0.58, z, 0.58, 1.33, span + 0.04, 1.16)
    }
  }
  cluster(4791, () => {
    const lacquer: Tint = [0.815, 0.154, 0.05]
    const paper = new Batch(surface('EMBER'), false)
    const slab: Tint = [1.02, 1.035, 1.01]
    box(0, base(-foot) - 0.13, -23.73, 4.12, 0.37, 0.59, slab, 0, 0, granite)
    for (let i = 0; i < steps; i++) {
      const z = -foot - (i + 0.5) * tread
      const y = base(-foot) + (i + 1) * rise
      const joint = rand(-1.02, 1.02)
      for (const side of [-1, 1]) {
        const edge = side * 2.04
        box(
          (edge + joint) / 2,
          y - 0.31,
          z,
          abs(edge - joint) - 0.008,
          0.62,
          tread + 0.01,
          slab,
          0,
          0,
          granite,
        )
        box(side * 2.23, y - 0.16, z, 0.46, 0.83, tread + 0.008, slab, 0, 0, stone)
      }
    }
    local(0, landing, -gate)
    box(0, -0.12, -1.09, 5.48, 0.24, 3.68, slab, 0, 0, granite)
    // A myojin torii has inward-leaning pillars, a projecting tie and a swept double lintel.
    for (const s of [-1, 1]) {
      const x = s * 1.91
      box(x, 0.17, 0, 0.92, 0.34, 0.92, slab, 0, 0, stone)
      box(x, 0.42, 0, 0.73, 0.18, 0.73, tile)
      box(x - s * 0.09, 2.2, 0, 0.51, 3.67, 0.53, lacquer, s * 0.052)
      box(x, 0.78, 0, 0.56, 0.63, 0.58, iron, s * 0.052)
      box(x - s * 0.03, 1.09, 0, 0.57, 0.07, 0.59, brass)
      box(s * 1.73, 3.97, 0, 0.8, 0.21, 0.78, iron)
      box(s * 1.73, 4.07, 0, 0.91, 0.08, 0.89, brass)
      const hook = s * 2.51
      box(hook, 2.89, 0, 0.04, 0.51, 0.04, iron)
      box(hook, 2.36, 0, 0.43, 0.61, 0.43, plaster, 0, 0, paper)
      for (const y of [2.03, 2.69]) box(hook, y, 0, 0.53, 0.09, 0.53, tile)
      for (const edge of [-1, 1]) box(hook + edge * 0.21, 2.36, 0.22, 0.039, 0.64, 0.04, beam)
    }
    box(0, 3.17, 0, 5.96, 0.31, 0.32, lacquer)
    box(0, 3.64, 0, 0.52, 0.96, 0.32, lacquer)
    box(0, 3.66, 0.25, 0.68, 0.97, 0.13, brass)
    box(0, 3.66, 0.33, 0.56, 0.86, 0.06, iron)
    box(0, 3.66, 0.38, 0.26, 0.26, 0.06, brass, Math.PI / 4)
    for (const [width, y, height, depth, tint] of [
      [3.52, 4.17, 0.28, 0.69, lacquer],
      [3.73, 4.38, 0.19, 0.92, tile],
    ] as const) {
      const lintel = new T.BoxGeometry(width * 2, height, depth, 48)
      const p = lintel.attributes.position
      const colors = []
      for (let i = 0; i < p.count; i++) {
        p.setY(i, p.getY(i) + 0.45 * (p.getX(i) / 3.73) ** 4)
        colors.push(...tint)
      }
      lintel.computeVertexNormals()
      lintel.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      wood.add(lintel.translate(0, y, 0).applyMatrix4(axes))
    }
    local()
    // Stone tōrō along the broken parapet, with recessed paper behind the mullions.
    function toro(x: number, y: number, z: number, scale: number) {
      local(x, y, z)
      function piece(h: number, w: number, d: number, mat = stone, tint: Tint = slab) {
        box(0, h * scale, 0, w * scale, d * scale, w * scale, tint, 0, 0, mat)
      }
      piece(0.09, 0.77, 0.2)
      piece(0.22, 0.56, 0.12)
      piece(0.56, 0.34, 0.64)
      piece(0.9, 0.55, 0.14)
      piece(1.03, 0.79, 0.14)
      piece(1.33, 0.45, 0.46, paper)
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          box(
            a * 0.245 * scale,
            1.33 * scale,
            b * 0.245 * scale,
            0.095 * scale,
            0.51 * scale,
            0.095 * scale,
            slab,
            0,
            0,
            stone,
          )
      for (const side of [-1, 1]) {
        box(
          side * 0.226 * scale,
          1.33 * scale,
          0,
          0.025 * scale,
          0.035 * scale,
          0.438 * scale,
          iron,
        )
        box(
          0,
          1.33 * scale,
          side * 0.226 * scale,
          0.438 * scale,
          0.035 * scale,
          0.025 * scale,
          iron,
        )
      }
      for (let k = 0; k < 5; k++) piece(1.62 + 0.069 * k, 0.95 - 0.149 * k, 0.096)
      piece(2, 0.21, 0.23)
      piece(2.14, 0.125, 0.11)
      local()
    }
    cluster(183, () => {
      // Flagstones connect the landing to the keep. A dark bed closes the joints.
      box(0, landing - 0.56, -43.8, 14.94, 0.92, 10.02, [0.32, 0.34, 0.3], 0, 0, stone)
      for (let i = 0; i < 10; i++) {
        for (let j = -5; j <= 5; j++) {
          box(
            1.38 * j + (i % 2) * 0.69,
            landing - 0.21,
            -39.35 - i * 1.03,
            1.365,
            0.41,
            1.016,
            slab,
            0,
            0,
            granite,
          )
        }
      }
    })
    cluster(748, () => {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const z = -foot - (i * (top - foot)) / 5,
            y = trailHeight(z)
          box(2.19 * side, y + 0.38, z, 0.25, 0.29, 0.25, iron)
          box(2.19 * side, y + 1.26, z, 0.21, 0.047, 0.21, brass)
          box(2.19 * side, y + 1.455, z, 0.135, 0.064, 0.135, iron)
          if (i === 1 || i === 4) {
            block(2.81 * side, y - 0.32, z, 1.03, 0.96, 1.11)
            toro(2.81 * side, y + 0.15, z, 0.96)
          }
        }
        for (let k = 0; k < 9; k++) {
          const z = -39.4 - k * 0.89
          block(side * 6.7, landing - 1.87, z, 1.26, 4.12, 0.97)
          for (let j = 0; j < rand(0, 2.8); j++)
            block(side * 6.67, landing + 0.41 + j * 0.43, z, 0.79, 0.45, 0.91)
          crown(side * rand(4.9, 6.6), landing + rand(0.2, 0.6), z, rand(1.12, 2.4), 12)
        }
        for (let i = 0; i < 64; i++) {
          const x = side * rand(2.07, 5.8),
            z = rand(-45.6, -39.65)
          const r = rand(0.19, 0.68) * (abs(x) - 1.1) * 0.37
          block(x, landing + r * 0.18, z, r * 1.3, r, r * 0.85)
          crown(x, landing + r * 0.48, z, rand(0.31, 1.08), 5)
        }
        toro(side * 2.56, landing, -40.94, 0.83)
        toro(side * 1.86, landing, -43.83, 0.81)
        for (let k = 0; k < 76; k++) {
          const z = rand(-35.5, -23.6),
            y = trailHeight(z)
          const x = side * rand(2.04, 3.09)
          crown(x, y + rand(0.08, 0.47), z, rand(0.27, 0.89), 6)
          if (k % 4 === 0) crown(x + side * 0.71, y + 0.57, z, rand(0.82, 1.44), 6)
        }
      }
    })
    // Folded maple leaves collect at the edges of each tread, below the rails.
    cluster(921, () => {
      for (let i = 0; i < 570; i++) {
        const stair = i < 340,
          j = i % steps
        const x = (rand() < 0.5 ? -1 : 1) * (1 - rand() ** 2) * (stair ? 1.91 : 3.6)
        const y = stair ? base(-foot) + (j + 1) * rise : landing
        const z = stair ? -foot - (j + rand(0.29, 0.71)) * tread : rand(-44.7, -35.53)
        const angle = rand(0, tau),
          size = rand(0.036, 0.108),
          amber = rand(0.095, 0.54)
        for (let k = -2; k <= 2; k++) {
          const a = angle + k * 0.61
          wood.add(
            grid(2, 2, (u, t) => {
              const r = t * size * (1 - abs(k) * 0.13),
                b = sin(t * Math.PI) * (u - 0.5) * 0.47 * size
              return [
                x + r * cos(a) - b * sin(a),
                y + 0.011 + abs(b) * 0.28 + r * r,
                z + r * sin(a) + b * cos(a),
                u * 0.2,
                t * 0.2,
                1.38,
                amber,
                0.031,
              ]
            }),
          )
        }
      }
    })
    granite.flush(court)
    paper.flush(court)
  })
  const treetops = new Canopy()
  for (let i = 0; i < 19; i++) {
    const side = i % 2 ? 1 : -1,
      z = rand(-30, -18),
      x = side * rand(5.8, 13.4)
    limb(
      [point(x, z, -0.6), v(x + side * 0.78, 10, z), v(x + side * 2.5, 20, z)],
      rand(0.55, 1.08),
      0.28,
    )
    treetops.add(x, 0, z, side * 2.5, 0, 20, 0.6)
    for (let k = 0; k < 4; k++) crown(x, rand(8, 19), z, rand(2.4, 5), 10)
  }
  // High cedar boughs frame the masonry throughout the climb.
  cluster(5901, () => {
    for (const side of [-1, 1]) {
      const x = side * 9.75
      treetops.add(x, 0, -34, side, 0, 24, 0.84)
      limb([point(x, -34, -1.3), v(x, 10, -34), v(x + side, 24, -34)], 0.78, 0.39)
      for (let j = 0; j < 9; j++) {
        const h = 11 + j * 1.24,
          reach = rand(1.25, 4.2),
          z = -34 + rand(-2.6, 2.6)
        const tx = x + side * (0.15 - reach)
        limb(
          [
            v(x + (side * (h - 10)) / 14, h, -34),
            v(x - side * reach * 0.5, h + 0.51, z),
            v(tx, h + 0.27, z),
          ],
          0.216,
          0.046,
        )
        crown(tx, h + 0.21, z, rand(1.42, 2.78), 14)
      }
    }
  })
  cluster(1901, () => treetops.flush(court))
  // Fallen coping and the smashed corner of the plaster gallery.
  for (let i = 0; i < 75; i++) {
    const x = rand(-5.23, -0.42),
      z = rand(-35.93, -32.66)
    const h = Math.max(0, 1.6 - 0.49 * abs(x + 3.1) - 0.35 * abs(z + 35.9))
    const r = rand(0.23, 0.87)
    box(
      x,
      4.45 + h * rand(0.1, 1),
      z,
      r * 1.5,
      r * 0.81,
      r,
      [0.92, 1, 0.95],
      rand(-0.8, 0.8),
      rand(-0.7, 0.7),
      stone,
    )
  }
  for (let i = 0; i < 11; i++) {
    const x = rand(-4.8, -1.9)
    box(
      x,
      rand(5.21, 6.15),
      rand(-35.8, -34.21),
      rand(1.7, 4.11),
      0.17,
      0.19,
      beam,
      rand(-1.11, 0.74),
      rand(-0.5, 0.54),
    )
  }
  // A torn field standard at the broken wall.
  const cloth = canvas(256)
  cloth.fillStyle = '#a33120'
  cloth.fillRect(0, 0, 256, 256)
  cloth.fillStyle = '#ebd496'
  for (let i = 0; i < 5; i++) {
    cloth.save()
    cloth.translate(128, 90)
    cloth.rotate((i * tau) / 5)
    cloth.beginPath()
    cloth.ellipse(0, -25, 17, 24, 0, 0, tau)
    cloth.fill()
    cloth.restore()
  }
  const flag = surface('BANNER', 'soil', texture(cloth))
  for (const [x, y, z] of [
    [-5, 7.9, -33],
    [9, 6, -39],
    [-5.14, 12.55, -42.99],
    [4.54, 12.15, -44.23],
  ]) {
    box(x, y, z, 0.095, 7, 0.095, beam)
    const geo = grid(27, 24, (u, t) => [
      x + u * 1.49,
      y + 3.42 - (1 - t) * (3.25 + rand(-0.56, 0.26) * (1 - t) ** 14),
      z + 0.18 * sin(u * 5 + t * 3),
      u,
      t,
    ])
    court.add(new T.Mesh(geo, flag))
  }
  vines = new Batch(surface('LEAF', 'soil', ivyMap()), false)
  function vine(x: number, y: number, z: number, w: number, len: number) {
    vines.add(
      grid(4, 6, (u, t) => {
        const dx = w * (u - 0.5),
          sag = 0.32 * sin(t * 7 + x) * t
        return [
          x + dx + sag,
          y + 0.17 * sin(u * 7) - t * len,
          z - 0.31 * dx + t * len * 0.29 + 0.2 * sin(t * 4),
          u,
          1 - t,
          0.92 - t * 0.27,
        ]
      }),
    )
  }
  function besideLanding(x: number) {
    return abs(x) < 2.8 ? (x < 0 ? -1 : 1) * (2.8 + abs(x) * 0.35) : x
  }
  // Vines gather below cracks and worn roof gutters.
  for (let i = 0; i < 116; i++) {
    const x = rand(-5.1, 7.53),
      y = i % 2 === 0 ? 10.79 : rand(5, 10.51)
    const z = -36.72 - 0.33 * x + 0.28 * (10.7 - y)
    if (x > 1.44 && x < 6.9 && i % 7 !== 0) continue
    const bank = besideLanding(x)
    vine(bank, y, z, rand(0.38, 1.07), rand(0.56, 2.56))
    if (i % 4 === 0) crown(bank, y, z, rand(0.45, 1.37), 5)
  }
  for (let i = 0; i < 46; i++) {
    const x = rand(-4.63, 1.64),
      top = i % 3 === 0
    const at = top ? x : besideLanding(x)
    vine(
      at,
      top ? 16.11 : 13.27,
      (top ? -37.89 : -36.97) - setback - 0.33 * at,
      rand(0.38, 1.08),
      rand(0.45, 1.68),
    )
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const x = s * rand(1.78, 3.31)
      vine(x, rand(6.4, 8.32), -21.32, rand(0.52, 0.95), rand(1, 3.55))
      crown(s * rand(1.98, 2.96), rand(3, 3.72), rand(-22.5, -20.37), 1, 4)
    }
    for (let i = 0; i < 27; i++) {
      const z = rand(-31, -23.2)
      crown(s * rand(1.76, 3), base(z), z, rand(0.38, 0.99), 6)
    }
  }
  for (let i = 0; i < 52; i++) {
    const x = rand(-4.88, 7.36),
      z = -36.8 - 0.33 * x
    const bank = besideLanding(x)
    if (x < 1.05 || x > 6.71) crown(bank, 10.63, z, rand(0.47, 1.41), 6)
    if (i % 2 === 0 && (x < 1 || x > 6.5)) vine(bank, 8.1, -36.12 - 0.33 * x, 0.7, rand(0.65, 2.71))
  }
  cluster(342, () => {
    for (let i = 0; i < 34; i++) {
      const x = rand(1.7, 7.65),
        y = rand(5.1, 11.38)
      const z = -36.74 - 0.33 * x + 0.278 * (10.75 - y)
      crown(x, y, z, rand(0.21, 0.72), 5)
      if (i % 3 === 0) vine(x, y, z, rand(0.22, 0.52), rand(0.55, 1.6))
    }
  })
  cluster(731, () => {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 11; j++) {
        const x = side * rand(1.68, 3.72)
        vine(x, landing + 4.45, -gate + 0.32, rand(0.32, 0.85), rand(0.52, 1.44))
        crown(x, landing + 4.41, -gate, rand(0.26, 0.75), 5)
      }
      for (let j = 0; j < 22; j++) {
        const z = rand(-35.12, -24)
        vine(2.22 * side, trailHeight(z) + rand(0.71, 1.24), z, rand(0.18, 0.47), rand(0.49, 1.67))
      }
    }
  })
  // Broken joists project from the exposed side of the keep.
  local(1, 10.75, -43 - setback, 0.32)
  for (let j = 0; j < 13; j++) {
    box(
      1.08 + j * 0.245,
      4.93 - j * 0.068,
      3.82,
      0.136,
      0.15,
      1.1 + 0.75 * sin(j * 4),
      beam,
      0.12,
      0.17 + 0.4 * sin(j * 0.66),
    )
  }
  box(2.43, 4.72, 4.08, 3.71, 0.21, 0.19, beam, -0.29)
  box(0.91, 3.21, 4.31, 0.18, 3.25, 0.15, beam, 0.66)
  box(1.43, 1.42, 4.74, 2.7, 0.16, 0.26, beam, 0.77)
  // A broken section of plaster exposes cross braces beneath the west gable.
  local(1, 10.75, -43 - setback, 0.32)
  for (let i = 0; i < 12; i++) {
    const x = rand(-5, -1),
      y = rand(0.38, 1.84)
    box(x, y, 4.68, rand(0.035, 0.093), rand(0.31, 0.94), 0.087, beam, rand(-0.91, 0.91))
  }
  local()
  for (const b of [wood, stone, leaves, vines, canopy]) b.flush(court)
  sky(scene)
  const birds: T.Group[] = []
  const black = new T.MeshBasicMaterial({ color: 0x302930, side: T.DoubleSide })
  for (let i = 0; i < 9; i++) {
    const bird = new T.Group()
    for (const s of [-1, 1])
      bird.add(
        new T.Mesh(
          grid(6, 2, (t, w) => [
            s * t * 0.57,
            sin(t * 3.5) * 0.12,
            (w - 0.45) * (0.27 - 0.19 * t) + t * t * 0.23,
            t,
            w,
          ]),
          black,
        ),
      )
    court.add(bird)
    birds.push(bird)
  }
  return (t: number, _camera: T.Camera) => {
    birds.forEach((bird, i) => {
      bird.position.set(
        14 - ((t * 2.13 + i * 1.6) % 34),
        16 + sin(i * 3.8) * 1.8 + i * 0.32,
        -39 - i * 1.6,
      )
      bird.rotation.y = 1.37
      bird.children.forEach(
        (wing, j) => (wing.rotation.z = (j ? 1 : -1) * (0.27 + 0.46 * sin(t * 6.5 + i))),
      )
    })
  }
}

export function sky(scene: T.Scene) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { night, time },
    vertexShader: `varying vec3 D;void main(){D=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader: `
   varying vec3 D;
   uniform float night,time;
   float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float n(vec2 p){
    vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
    return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
   }
   float fbm(vec2 p){
    float f=0.,a=.5;
    for(int i=0;i<6;i++){ f+=a*n(p);p=p*2.11+7.;a*=.5; }
    return f;
   }
   void main(){
    vec3 r=normalize(D);
    float halo=pow(max(0.,dot(normalize(vec3(.64,.42,-1.)),r)),9.);
    vec2 p=r.xz/(max(.12,r.y)+.19)*2.2;
    float clouds=fbm(p*1.44+time*.006);
    vec3 col=mix(vec3(.84,.69,.55),vec3(.26,.49,.69),smoothstep(.13,.91,r.y));
    col=mix(col,vec3(.63,.61,.66),smoothstep(.35,.57,clouds))+halo*vec3(.185,.098,.026)-smoothstep(.49,.7,clouds)*vec3(.22,.214,.15);
    float a=atan(r.x,-r.z);
    for(int i=0;i<4;i++){
     float j=float(i);
     float ridge=fbm(vec2(a*4.,j*27.));
     // Cross the azimuth wrap on a continuous second noise interval.
     if(abs(a)>2.32){
       float back=atan(-r.x,r.z);
       ridge=mix(ridge,fbm(vec2(back*4.,j*27.+11.)),smoothstep(2.32,2.96,abs(a)));
     }
     float height=ridge*.39+.12-j*.051;
     if(r.y<height)col=mix(vec3(.59,.62,.68),vec3(.086,.167,.17),j*.26)+.16*smoothstep(.0,.14,height-r.y);
    }
    col=mix(col,vec3(.24,.35,.36),1.-smoothstep(13.,21.,-cameraPosition.z));
    float fort=smoothstep(14.,22.,-cameraPosition.z)*(1.-smoothstep(42.,60.,-cameraPosition.z));
    col*=1.-fort*.17;
    gl_FragColor=vec4(col*mix(vec3(1.),vec3(.095,.19,.35),night),1.);
   }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(120, 32, 18), mat)
  dome.frustumCulled = false
  dome.renderOrder = 9
  scene.add(dome)
}
