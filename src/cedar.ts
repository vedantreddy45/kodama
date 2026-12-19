import * as T from 'three'
import { Batch, grid } from './forest'
import { v, tau, cos, sin, rand, cluster } from './land'

type Knot = [number, number, number, number]
type Crown = (x: number, y: number, z: number, r: number, count: number) => void

// A knot describes both the line of growth and the local radius. Sample both
// splines at the same parameter so the shoulder of a fork stays on its bend.
export function limb(batch: Batch, knots: Knot[], seed: number) {
  const curve = new T.CatmullRomCurve3(knots.map(([x, y, z]) => v(x, y, z)))
  const length = curve.getLength(),
    width = knots[0][3]
  const sides = width > 0.95 ? 96 : width > 0.36 ? 46 : width > 0.14 ? 21 : 9
  const n = Math.ceil(Math.max(knots.length * 4, length * (width > 0.28 ? 6 : 3.2)))
  const axes = curve.computeFrenetFrames(n, false)
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const t = curve.getUtoTmapping(i / n, 0),
      h = t * (knots.length - 1)
    const j = Math.min(knots.length - 2, Math.floor(h)),
      f = h - j
    const a = knots[j][3],
      b = knots[j + 1][3]
    const r = a + (b - a) * f
    const p = curve.getPoint(t),
      s = (length * i) / n
    const A = axes.normals[i],
      B = axes.binormals[i]
    const wobble = 0.08 * r
    p.addScaledVector(A, wobble * sin(s * 2.11 + seed)).addScaledVector(
      B,
      wobble * cos(s * 2.67 + seed),
    )
    return { p, A, B, r, s }
  })
  const tiles = Math.max(1, Math.round(width * 2.72))
  const g = grid(sides, n, (u, t) => {
    const { p, A, B, r, s } = rows[Math.round(t * n)]
    const a = u * tau + seed + 0.24 * sin(0.92 * s + seed) + 0.096 * s
    // Broad buttresses divide into smaller furrows, with short broken ridges.
    const f = a + 0.076 * sin(5 * a + s * 0.36) + 0.053 * sin(s * 1.51 - 3 * a)
    const fluting =
      0.106 * cos(5 * f + 0.23 * s) + 0.079 * sin(8 * f - 0.39 * s) + 0.039 * cos(13 * f + s * 0.61)
    const ridge = 0.025 * sin(21 * f + 0.77 * s) + 0.017 * cos(32 * a + 0.84 * s) * sin(s * 3.54)
    const k = 1 + fluting + (sides > 24 ? ridge : 0) + 0.029 * sin(s * 4.2 + f * 2)
    const pt = p
      .clone()
      .addScaledVector(A, r * k * cos(a))
      .addScaledVector(B, r * 0.91 * k * sin(a))
    const shade = 0.97 + 1.27 * fluting + 1.1 * ridge
    return [pt.x, pt.y, pt.z, tiles * u, s * 0.42 + seed, shade]
  })
  // UVs split at the seam. Share the normal there so it never catches a line of light.
  const normals = g.attributes.normal
  for (let j = 0; j <= n; j++) {
    const a = j * (sides + 1),
      b = a + sides
    const normal = v()
      .fromBufferAttribute(normals, a)
      .add(v().fromBufferAttribute(normals, b))
      .normalize()
    for (const i of [a, b]) normals.setXYZ(i, normal.x, normal.y, normal.z)
  }
  batch.add(g)
}

// Several generations of growth. The low fork reaches past the eaves on the
// right. Higher limbs lean back, leaving the split gable visible from the stairs.
export function oldCedar(batch: Batch, crown: Crown) {
  const trunk: Knot[] = [
    [4.88, 9.61, -39.38, 1.47],
    [4.39, 11.3, -39.75, 1.58],
    [4.21, 12.64, -39.74, 1.36],
    [4.38, 13.9, -39.76, 1.05],
    [4.29, 15.51, -39.87, 1.19],
    [4.75, 16.73, -39.97, 1.01],
    [4.97, 18.24, -40.33, 0.94],
    [4.77, 19.13, -40.45, 0.79],
    [5.55, 20.54, -40.7, 0.74],
    [5.47, 21.49, -41.03, 0.5],
    [5.81, 23.45, -41.26, 0.36],
    [5.22, 25.41, -41.52, 0.23],
    [5.49, 27, -41.3, 0.038],
  ]
  limb(batch, trunk, 1.37)
  const leaders: Knot[][] = [
    [
      [4.58, 14.82, -39.69, 0.7],
      [4.97, 16.18, -39.33, 0.71],
      [5.56, 16.85, -39.29, 0.53],
      [6.92, 17.42, -39.48, 0.44],
      [7.61, 17.31, -39.08, 0.39],
      [8.41, 17.72, -38.67, 0.29],
      [9.55, 17.97, -38.85, 0.21],
      [10.66, 18.41, -38.19, 0.078],
      [11.47, 18.44, -37.98, 0.019],
    ],
    [
      [4.73, 16.68, -40, 0.66],
      [4.31, 18.33, -39.66, 0.58],
      [3.88, 18.79, -39.42, 0.53],
      [2.81, 19.39, -39.51, 0.41],
      [2.14, 20.35, -39.34, 0.29],
      [1.18, 20.66, -39.18, 0.23],
      [0.4, 21.25, -38.49, 0.15],
      [-0.86, 21.49, -38.46, 0.026],
    ],
    [
      [4.82, 17.65, -40.39, 0.55],
      [5.57, 18.64, -40.92, 0.51],
      [6.21, 19.01, -41.97, 0.48],
      [6.57, 19.84, -42.63, 0.34],
      [7.47, 20.39, -43.61, 0.28],
      [9.01, 20.75, -43.72, 0.19],
      [10.36, 22.4, -44, 0.033],
    ],
    [
      [5.14, 19.34, -40.48, 0.52],
      [5.86, 20.37, -39.96, 0.48],
      [6.55, 20.91, -39.46, 0.33],
      [7.14, 21.02, -38.91, 0.31],
      [7.6, 22.04, -38.46, 0.26],
      [8.16, 22.52, -37.38, 0.17],
      [8.19, 23.61, -36.83, 0.021],
    ],
    [
      [5.37, 20.67, -40.93, 0.47],
      [4.9, 21.21, -41.56, 0.42],
      [4.32, 21.57, -42.23, 0.36],
      [3.64, 22.85, -42.39, 0.33],
      [2.48, 23.13, -43.69, 0.185],
      [1.07, 24.76, -43.88, 0.02],
    ],
    [
      [5.43, 21.8, -41.1, 0.34],
      [5.83, 22.56, -41.8, 0.33],
      [6.2, 22.91, -42.51, 0.31],
      [7.52, 23.33, -43, 0.24],
      [8.38, 24.6, -43.51, 0.04],
    ],
    [
      [4.26, 14.2, -39.9, 0.44],
      [3.8, 15.92, -40.48, 0.45],
      [3.08, 16.69, -41.47, 0.36],
      [2.67, 17.94, -42.69, 0.31],
      [1.11, 19.61, -43.88, 0.18],
      [0.36, 20.66, -44, 0.028],
    ],
  ]
  // Raised collars and old bark folds connect the existing root flares with the forks.
  for (const [i, knots] of (
    [
      [
        [4.4, 11.24, -38.86, 0.47],
        [4.66, 13.09, -38.81, 0.38],
        [4.44, 14.24, -38.99, 0.26],
        [4.85, 15.9, -39.03, 0.31],
        [5.51, 16.74, -39.01, 0.18],
        [6.56, 17.29, -39.41, 0.03],
      ],
      [
        [3.23, 10.94, -39.32, 0.51],
        [3.4, 12.6, -39.14, 0.34],
        [3.84, 13.89, -39.09, 0.25],
        [3.58, 15.33, -39.37, 0.21],
        [4.12, 16.68, -39.3, 0.19],
        [4.5, 17.8, -39.68, 0.02],
      ],
      [
        [5.52, 11.02, -39.18, 0.45],
        [5.19, 12.61, -39.28, 0.32],
        [5.06, 14.13, -39.17, 0.23],
        [5.29, 15.84, -39.64, 0.18],
        [5.02, 16.81, -39.97, 0.02],
      ],
      [
        [4.65, 16.44, -39.44, 0.27],
        [4.56, 17.72, -39.46, 0.23],
        [4.82, 18.36, -39.5, 0.16],
        [4.81, 19.33, -39.77, 0.12],
        [5.61, 20.4, -40.22, 0.02],
      ],
    ] as Knot[][]
  ).entries())
    limb(batch, knots, 4.61 + i)
  // Old, storm-broken growth below the crown, with bare forked ends.
  limb(
    batch,
    [
      [7.45, 17.33, -39.11, 0.218],
      [7.97, 17.7, -38.8, 0.147],
      [8.89, 17.5, -38.27, 0.115],
      [9.53, 17.03, -38.04, 0.072],
      [10.18, 17.13, -37.89, 0.019],
    ],
    7.8,
  )
  limb(
    batch,
    [
      [8.9, 17.5, -38.28, 0.094],
      [9.04, 17.15, -38.01, 0.05],
      [9.42, 16.91, -37.91, 0.02],
    ],
    12.7,
  )
  limb(
    batch,
    [
      [4.46, 15.89, -39.23, 0.228],
      [4.49, 16.88, -38.99, 0.207],
      [4.21, 17.49, -38.69, 0.142],
      [3.58, 17.74, -38.31, 0.054],
      [3.41, 18.04, -38.09, 0.013],
    ],
    3.2,
  )
  limb(
    batch,
    [
      [5.03, 17.91, -40.18, 0.27],
      [5.53, 18.2, -39.65, 0.19],
      [6.02, 18.24, -39.12, 0.15],
      [6.83, 18.83, -38.91, 0.073],
      [7.22, 19.03, -38.72, 0.012],
    ],
    4.12,
  )
  // Keep the established outer crown layout and the rest of the seeded forest.
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      x = cos(a) * rand(3, 7),
      z = sin(a) * 4,
      y = rand(18.9, 24)
    crown(5 + x, Math.max(y, 21.65), -40 + z, 2.89, 27)
  }
  cluster(80417, () => {
    leaders.forEach((knots, i) => {
      limb(batch, knots, i * 4.81)
      // Branchlets grow from an actual knot and fork again at the next bend.
      for (let j = 3; j < knots.length - 1; j++) {
        const [x, y, z, r] = knots[j]
        const sign = (i + j) % 2 === 0 ? 1 : -1,
          a = rand(0, tau)
        const dx = cos(a) * rand(1.1, 2.31),
          dz = sin(a) * rand(1.31, 2.86),
          dy = rand(0.61, 1.89)
        const ex = x + dx,
          ey = y + dy,
          ez = z + dz
        limb(
          batch,
          [
            [x, y, z, r * 0.64],
            [x + dx * 0.23, y + 0.49, z + dz * 0.44, r * 0.47],
            [x + dx * 0.76, y + dy * 0.64, z + dz * 0.73, r * 0.29],
            [ex, ey, ez, 0.016],
          ],
          i + j * 0.385,
        )
        limb(
          batch,
          [
            [x + dx * 0.23, y + 0.49, z + dz * 0.44, r * 0.265],
            [x + dx * 0.34 - 0.31 * sign, y + 0.88, z + 0.57 * dz, r * 0.17],
            [x + dx * 0.51 - 0.46 * sign, ey + 0.62, z + dz * 0.68, 0.011],
          ],
          2.44 + j,
        )
        crown(ex, ey, ez, rand(0.87, 1.92), 13)
        crown(x + dx * 0.51 - 0.46 * sign, ey + 0.61, z + dz * 0.68, 1.12, 8)
      }
      const [x, y, z] = knots.at(-1)!
      crown(x, y, z, 2.63, 29)
    })
    crown(5.47, 24.7, -41, 3.82, 28)
    // Small epiphytes sit in the damp crotches, leaving the silhouette readable.
    for (const [x, y, z] of [
      [5.73, 17.55, -39.03],
      [7.69, 17.71, -38.81],
      [4, 19.14, -39.24],
      [3.51, 12.8, -38.83],
      [6.92, 21.37, -39.03],
    ]) {
      crown(x, y, z, 0.63, 11)
    }
  })
}
