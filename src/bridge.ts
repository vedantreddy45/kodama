import * as T from 'three'
import { Batch, grid } from './forest'
import { surface } from './light'
import { v, pi, cos, sin, rand, tau, cluster } from './land'

type Color = [number, number, number]
const vermilion: Color = [0.631, 0.166, 0.085],
  wood: Color = [0.366, 0.286, 0.182],
  dark: Color = [0.187, 0.124, 0.081],
  split: Color = [0.61, 0.465, 0.261],
  iron: Color = [0.113, 0.117, 0.109]
type Plant = (x: number, y: number, z: number, r: number, count: number, k?: number) => void
type Stone = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  shade?: number,
) => void

export function crossing(root: T.Group, rock: Stone, crown: Plant, vine: Plant) {
  const timber = new Batch(surface('BRIDGE', 'bark'))
  const verdure = new Batch(surface('RAMPART', 'granite'), false)
  // Rough octagonal sections with checked ends. Joint to joint coordinates
  // keep slipped and tilted members attached to the original load-bearing frame.
  function log(
    a: T.Vector3,
    b: T.Vector3,
    w: number,
    h: number,
    tint: Color,
    tear = 0,
    moss = false,
  ) {
    const axis = b.clone().sub(a),
      len = axis.length()
    axis.normalize()
    const y = Math.abs(axis.y) > 0.93 ? v(0, 0, 1) : v(0, 1, 0)
    const across = axis.clone().cross(y).normalize()
    y.crossVectors(across, axis)
    const edges = [
      [-0.79, 1],
      [0.81, 1],
      [1, 0.76],
      [1, -0.79],
      [0.8, -1],
      [-0.79, -1],
      [-1, -0.76],
      [-1, 0.81],
    ]
    const shift = rand(),
      age = rand(0.76, 1.14)
    const ends = edges.map(() => rand(0.05, 1) * tear)
    const batch = moss ? verdure : timber
    batch.add(
      grid(8, 6, (u, t) => {
        const i = Math.round(u * 8) % 8,
          [dx, dy] = edges[i]
        const bulge = 1 + 0.073 * sin(shift * 21 + i * 1.9 + 13 * t)
        const cap = t === 0 || t === 1
        const f = Math.max(0, Math.min(1, t * 1.5 - 0.25))
        const p = a.clone().addScaledVector(axis, f * len + ends[i] * f ** 5)
        if (!cap)
          p.addScaledVector(y, h * 0.5 * dy * bulge).addScaledVector(across, w * 0.5 * dx * bulge)
        return [
          p.x,
          p.y,
          p.z,
          u * (w + h) * 1.84 + shift,
          t * len * 0.6,
          ...(cap && t === 1 && tear ? split : tint).map((c) => c * age * (0.8 + 0.19 * dy)),
        ]
      }),
    )
  }
  // Arched deck. It turns away from the bank and sags at both fractured ends.
  const path = new T.CatmullRomCurve3([
    v(-4.18, 0.24, -3.51),
    v(-3.84, 1.13, -5.04),
    v(-3.26, 1.71, -6.81),
    v(-2.31, 1.61, -8.21),
    v(-1.05, 1.17, -9.7),
    v(0.49, 1.18, -10.7),
    v(1.69, 1.24, -11.14),
    v(2.91, 0.63, -11.87),
  ])
  function p(t: number, side = 0, lift = 0) {
    const pt = path.getPoint(t)
    const tangent = path.getTangent(t)
    pt.addScaledVector(v(-tangent.z, 0, tangent.x).normalize(), side)
    pt.y += lift + side * (0.038 * sin(21 * t) - 0.19 * Math.exp(-((t - 0.393) ** 2) * 286))
    return pt
  }
  cluster(7432, () => {
    const span = (t: number) => t < 0.413 || t > 0.704
    for (let j = 0; j < 66; j++) {
      const t = j / 66
      if (!span(t) || [15, 23, 50].includes(j)) continue
      const a = p(t, rand(-0.96, -0.77), rand(-0.03, 0.022)),
        b = p(t, rand(0.79, 0.97), rand(-0.034, 0.03))
      if (j === 24 || j === 49) b.y += 0.18
      if (j === 26 || j === 47) b.y -= 0.24
      if (j === 27 || j === 48) b.lerp(a, 0.38)
      log(a, b, 0.196, 0.116, j % 7 === 1 ? dark : wood, j % 4 === 0 ? 0.082 : 0)
      if (j % 3 !== 1) {
        const s = rand(0.39, 0.84),
          r = rand(0.18, 0.55)
        log(p(t, s - r, 0.067), p(t, s, 0.079), 0.155, 0.051, [0.52, 0.88, 0.28], 0.04, true)
        const bud = p(t, s, 0.073)
        crown(bud.x, bud.y, bud.z, rand(0.145, 0.336), 5)
      }
      for (const sign of [-1, 1]) {
        const edge = sign * 0.706
        log(p(t, edge, -0.196), p(t + 1 / 66, edge, -0.196), 0.231, 0.276, dark)
        log(p(t, edge, -0.072), p(t + 1 / 66, edge, -0.072), 0.259, 0.112, wood)
        if (sign === 1 && j % 2 === 0) {
          const bud = p(t, 0.913, 0.069)
          vine(bud.x, bud.y, bud.z, rand(0.21, 0.49), rand(0.22, 0.71))
          log(
            p(t, 0.83, 0.05),
            p(t + 1 / 61, 0.83, 0.058),
            0.18,
            0.113,
            [0.53, 0.78, 0.29],
            0.09,
            true,
          )
        }
      }
    }
    for (const s of [-1, 1]) {
      const posts = [0.004, 0.092, 0.181, 0.268, 0.356, 0.764, 0.851, 0.948]
      for (const [i, t] of posts.entries()) {
        const base = p(t, s * 0.733, -0.29)
        const broken = i === 4 || (i === 5 && s < 0) || (i === 3 && s === 1)
        const drift = broken ? rand(-0.39, 0.36) : rand(-0.087, 0.062)
        const upper = p(t, s * 0.736 + drift, broken ? 0.21 : 0.758)
        log(base, upper, 0.111, 0.112, vermilion, broken ? 0.125 : 0)
        if (!broken) {
          log(upper, upper.clone().add(v(0, 0.075, 0)), 0.126, 0.126, iron)
          log(
            upper.clone().add(v(0, 0.076, 0)),
            upper.clone().add(v(0, 0.12, 0)),
            0.084,
            0.084,
            iron,
          )
        }
        const stilt = base.clone()
        stilt.y = -0.15
        stilt.x += rand(-0.083, 0.059)
        log(stilt, base, 0.173, 0.174, wood)
        if (i > 0 && i !== 5) {
          const last = posts[i - 1]
          const bad = i === 4 || (i === 6 && s < 0) || (i === 3 && s === 1)
          if (i !== 4) log(stilt, p(last, s * 0.71, -0.28), 0.123, 0.135, dark)
          if (i !== 1 && i !== 6) log(p(last, s * 0.68, -1.63), base, 0.118, 0.113, dark)
          for (const h of [0.318, 0.685]) {
            const a = p(last, s * 0.737, h)
            if (bad) {
              if (i === 3 && s === 1)
                log(a, p(t - 0.027, s * 0.79, h * 0.64), 0.074, 0.086, vermilion, 0.147)
              if (i === 4 && s === -1)
                log(a, p(t - 0.031, s * 0.733 + 0.046, h * 0.71), 0.074, 0.086, vermilion, 0.187)
              continue
            }
            const mid = p((t + last) * 0.5, s * 0.738, h)
            log(a, mid, 0.078, 0.086, vermilion)
            log(mid, p(t, s * 0.737 + drift, h), 0.078, 0.086, vermilion)
          }
        }
      }
      // Surviving beams split into thinner shards pointing into the breach.
      for (let j = 0; j < 13; j++) {
        const side = (j - 6) * 0.128
        const t = s > 0 ? 0.404 : 0.723
        const end = p(t + s * rand(0.022, 0.083), side + rand(-0.046, 0.042), rand(-0.44, 0.022))
        log(p(t, side, -0.126), end, 0.103, rand(0.058, 0.113), wood, 0.237)
        for (let k = 0; k < 3; k++) {
          const a = end.clone().lerp(p(t, side, -0.126), 0.19)
          log(
            a,
            end.clone().add(v(s * rand(0.053, 0.269), rand(-0.091, 0.091), -0.095 * s)),
            0.016,
            0.028,
            split,
            0.043,
          )
        }
      }
    }
    for (let j = 0; j < 6; j++) {
      const t = 0.466 + j * 0.041
      const foot = p(t, (j % 2 ? 1 : -1) * 0.479)
      foot.y = -0.11
      const end = foot.clone().add(v(rand(-0.19, 0.14), rand(0.21, 0.69), rand(-0.07, 0.14)))
      log(foot, end, 0.137, 0.158, dark, 0.18)
      log(
        foot.clone().add(v(-0.28, 0.151, 0.14)),
        foot.clone().add(v(0.47, 0.167, -0.16)),
        0.109,
        0.089,
        wood,
        0.13,
      )
    }
    log(p(0.319, 0.712, 0.091), p(0.429, 1.13, -0.67), 0.092, 0.108, vermilion, 0.22)
    log(p(0.38, -0.742, 0.058), p(0.436, -0.07, -0.31), 0.085, 0.14, dark, 0.153)
    log(p(0.068, -0.623, 0.105), p(0.249, 0.522, 0.132), 0.149, 0.093, wood, 0.237)
    for (let j = 0; j < 13; j++) {
      const t = 0.264 + 0.013 * j,
        a = p(t, 0.785, 0.083)
      vine(a.x, a.y, a.z, 0.261, rand(0.36, 0.91))
      crown(a.x, a.y, a.z, rand(0.153, 0.366), 4, 1.27)
    }
    // Ivy creeps along the leaning posts, with vines trailing beneath the break.
    for (let j = 0; j < 33; j++) {
      const t = rand() > 0.33 ? rand(0.064, 0.39) : rand(0.746, 0.956)
      const a = p(t, 0.846, 0.124)
      crown(a.x, a.y, a.z, rand(0.16, 0.36), 5, 1.06)
      if (j % 3 === 0) vine(a.x, a.y, a.z, 0.231, rand(0.48, 0.93))
    }
    for (let j = 0; j < 31; j++) {
      const a = p(rand(0.802, 1), rand(-0.78, 0.84)),
        r = rand(0.36, 0.84)
      rock(a.x, 0.011, a.z, r, r * 0.87, r)
      crown(a.x, 0.53 * r, a.z, 0.87 * r, 6)
    }
  })
  timber.flush(root)
  verdure.flush(root)
}
