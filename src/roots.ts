import * as T from 'three'
import { grid, Batch } from './forest'
import { sin, cos, v, tau, shadow, ground } from './land'

// Cross-sections compress against the soil or masonry. The upper flanges taper into
// the trunk, and small secondary roots share a stretch of the parent's centreline.
export function buttress(batch: Batch, knots: number[][], width: number, wall = false, seed = 0) {
  const curve = new T.CatmullRomCurve3(knots.map(([x, y, z]) => v(x, y, z)))
  const slices = width > 0.25 ? 54 : 28
  const outward = wall ? v(0.316, 0, 0.948) : v(0, 1, 0)
  const ridges = width > 0.31 ? 32 : 16
  const spans = Array.from({ length: slices + 1 }, (_, i) => {
    const t = i / slices,
      p = curve.getPointAt(t),
      tangent = curve.getTangentAt(t)
    const across = tangent.clone().cross(outward).normalize()
    const top = across.clone().cross(tangent).normalize()
    const r =
      width *
      Math.pow(1.01 - t, 0.77) *
      (0.97 + 0.077 * sin(17 * t + seed) + 0.055 * sin(39 * t + seed))
    if (!wall && i % 3 === 0) shadow(p.x, p.z, r * 1.8, r * 1.7, 0.64)
    return { p, across, top, r }
  })
  batch.add(
    grid(ridges, slices, (u, t) => {
      const { p, across, top, r } = spans[Math.round(t * slices)]
      const a = u * tau + 0.23 * sin(8 * t + seed) + t * 0.41
      const bark =
        1 + 0.11 * sin(5 * a + 3 * t) + 0.074 * cos(8 * a - 6 * t) + 0.04 * cos(14 * a + t * 5)
      const depth = wall ? 0.63 : 0.79
      const pt = p
        .clone()
        .addScaledVector(across, r * cos(a) * bark)
        .addScaledVector(top, r * (depth * sin(a) * bark + 0.11 * sin(a * 3)) + r * 0.09)
      return [
        pt.x,
        pt.y,
        pt.z,
        u * Math.ceil(width * 2.4),
        t * curve.getLength() * 0.48,
        0.66 + 0.34 * sin(a) + 0.6 * (bark - 1),
      ]
    }),
  )
}

export function clearingRoots(batch: Batch) {
  const trails = [
    [
      [-3.18, -5.04, 1.77],
      [-2.91, -4.84, 0.79],
      [-2.46, -4.54, 0.34],
      [-2.23, -4.23, 0.13],
      [-1.56, -4.07, 0.13],
      [-1.12, -4.16, 0.13],
      [-0.78, -4.06, 0.085],
      [-0.44, -3.9, -0.06],
    ],
    [
      [-3.39, -4.56, 1.8],
      [-3.02, -4.16, 0.68],
      [-2.64, -3.92, 0.27],
      [-2.41, -3.51, 0.11],
      [-2.02, -3.18, 0.125],
      [-1.76, -2.65, 0.04],
      [-1.32, -2.36, 0.08],
      [-0.87, -2.01, -0.095],
    ],
    [
      [-3.55, -4.48, 1.16],
      [-3.02, -3.74, 0.24],
      [-2.82, -3.12, 0.18],
      [-2.56, -2.85, 0.09],
      [-2.52, -2.43, 0.048],
      [-1.87, -1.91, -0.14],
    ],
    [
      [-2.69, -3.97, 0.31],
      [-2.32, -3.6, 0.18],
      [-1.97, -3.54, 0.11],
      [-1.6, -3.4, 0.097],
      [-1.21, -3.14, -0.025],
    ],
    [
      [-2.9, -4.8, 0.71],
      [-2.24, -4.63, 0.22],
      [-1.83, -4.72, 0.12],
      [-1.31, -4.84, 0.093],
      [-0.84, -4.77, -0.03],
    ],
    [
      [-1.94, -3.07, 0.11],
      [-1.63, -2.9, 0.12],
      [-1.26, -2.84, 0.136],
      [-1.04, -2.7, 0.1],
      [-0.78, -2.6, -0.04],
    ],
  ]
  trails.forEach((line, i) =>
    buttress(
      batch,
      line.map(([x, z, h]) => [x, ground(x, z) + h, z]),
      [0.73, 0.61, 0.5, 0.164, 0.21, 0.115][i],
      false,
      i,
    ),
  )
}
export function keepRoots(batch: Batch) {
  const face = (x: number, y: number, lift: number) => [
    x,
    y,
    -36.896 - 0.33 * x + 0.278 * (10.75 - y) + lift,
  ]
  // The trunk is offset to the east. Most roots find the wall joint below the eaves.
  const seams = [
    [
      [4.32, 10.9],
      [4.07, 10.23],
      [3.6, 9.72],
      [3.48, 9.2],
      [2.92, 8.87],
      [2.83, 8.01],
      [2.45, 7.61],
      [2.61, 6.94],
      [2.34, 6.18],
      [1.69, 5.7],
      [1.25, 4.34],
    ],
    [
      [4.76, 10.92],
      [5.03, 10.34],
      [5.02, 9.6],
      [5.52, 9.17],
      [5.65, 8.34],
      [6.38, 7.86],
      [6.22, 7.33],
      [6.74, 6.57],
      [6.76, 5.5],
      [7.1, 4.2],
    ],
    [
      [3.97, 10.95],
      [3.31, 10.59],
      [2.39, 10.45],
      [2.01, 10.16],
      [1.89, 9.63],
      [1.17, 9.27],
      [0.44, 9.18],
      [-0.25, 8.93],
      [-1.42, 8.88],
    ],
    [
      [5.24, 10.94],
      [5.76, 10.7],
      [6.59, 10.64],
      [7.1, 10.25],
      [7.7, 9.87],
      [8.35, 9.82],
      [9, 9.21],
    ],
    [
      [3.44, 9.42],
      [3.17, 8.99],
      [3.51, 8.53],
      [3.64, 7.78],
      [4.03, 7.46],
      [4.21, 6.42],
      [4.64, 6.03],
      [4.91, 4.46],
    ],
    [
      [2.89, 8.19],
      [2.36, 7.86],
      [1.87, 7.8],
      [1.43, 7.38],
      [0.81, 7.24],
      [0.64, 6.8],
      [-0.06, 6.61],
    ],
    [
      [5.51, 9.22],
      [5.94, 8.86],
      [6.74, 8.76],
      [7.27, 8.42],
      [7.48, 8.08],
      [8.82, 7.45],
    ],
    [
      [4.6, 10.9],
      [4.38, 10.21],
      [4.6, 9.92],
      [4.43, 9.34],
      [4.47, 8.43],
      [4.16, 8.09],
      [4.07, 7.77],
    ],
    [
      [2.04, 10.37],
      [1.6, 10.01],
      [0.96, 10.03],
      [0.48, 9.73],
      [0.39, 9.32],
    ],
    [
      [6.33, 7.85],
      [6.65, 7.3],
      [7.55, 7.26],
      [8.1, 6.99],
      [8.32, 6.29],
    ],
    [
      [2.52, 7.04],
      [2.26, 6.26],
      [2.73, 5.95],
      [2.89, 5.38],
      [2.75, 4.16],
    ],
  ]
  seams.forEach((line, i) => {
    const w = [0.78, 0.6, 0.514, 0.35, 0.262, 0.178, 0.155, 0.21, 0.12, 0.145, 0.16][i]
    const nodes = line.map(([x, y], j) =>
      face(x, y, j === line.length - 1 ? -0.28 : 0.056 + 0.032 * sin(j * 3)),
    )
    if (i < 4 || i === 7) {
      const x = line[0][0]
      nodes.unshift(
        [4.37, 15.4, -40.06],
        [x, 13.47, -39.61],
        [x + 0.18 * sin(i), 12.64, -39.03],
        [x, 11.43, -38.85],
      )
    }
    buttress(batch, nodes, w, true, i)
    if (i < 7) {
      const side = nodes
        .slice(-5)
        .map(([x, y, z], j) => [
          x + 0.18 * sin(i + j * 2) + 0.11 * j,
          y + 0.09 * sin(i + j),
          z + 0.11 - 0.04 * j,
        ])
      buttress(batch, side, w * 0.25, true, i + 2)
    }
  })
}
