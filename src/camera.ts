import * as T from 'three'
import { trailHeight, path, clamp, smooth } from './land'

export const duration = 30
export const fortView = 18.6

// One continuous track. Time, distance along -Z, lateral offset, eye height,
// yaw, pitch and vertical field of view. The first poses reprise the clearing.
const keys = [
  [0, 0.12, 0.035, 1.53, -0.025, -0.035, 52],
  [0.9, 0.77, 0.048, 1.48, -0.216, 0.001, 48],
  [2.45, 1.76, -0.21, 1.25, -0.73, 0.068, 34],
  [3.58, 2.37, 0.15, 1.27, -0.803, 0.064, 35],
  [4.68, 2.85, 0.37, 1.35, -0.605, 0.037, 43],
  [5.73, 3.53, 0.34, 1.45, -0.293, 0.017, 50],
  [6.75, 4.76, 0.12, 1.53, -0.055, 0.019, 53],
  [7.66, 6.12, 0.025, 1.52, -0.101, -0.016, 54],
  [8.74, 8.02, -0.035, 1.45, -0.045, -0.055, 54],
  [9.79, 9.87, -0.21, 1.35, 0.077, -0.067, 54],
  [10.64, 11.42, -0.055, 1.27, 0.021, -0.056, 54],
  [11.32, 12.64, 0.03, 1.2, -0.096, -0.046, 55],
  [13.35, 16.32, 0.08, 1.28, -0.02, 0.1, 57],
  [15.45, 19.81, -0.025, 1.52, 0.036, 0.19, 58],
  [17.38, 22.87, -0.16, 1.68, 0.015, 0.32, 59],
  [fortView, 24.67, -0.21, 1.69, -0.015, 0.399, 60],
  [21.4, 28.85, -0.08, 1.63, -0.023, 0.411, 60],
  [23.5, 31.96, 0.02, 1.62, -0.012, 0.365, 60],
  [25.02, 34.18, 0.03, 1.53, -0.026, 0.226, 59],
  [26.36, 35.93, -0.04, 1.52, -0.075, 0.129, 58],
  [28.38, 37.13, -0.36, 1.57, -0.122, 0.216, 62],
  [duration, 37.56, -0.48, 1.61, -0.142, 0.277, 65],
]

export function frame(camera: T.PerspectiveCamera, t: number) {
  let i = 0
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++
  const b = keys[i],
    c = keys[i + 1],
    a = keys[i - 1] ?? b,
    d = keys[i + 2] ?? c
  const dt = c[0] - b[0],
    u = clamp((t - b[0]) / dt)
  function spline(k: number) {
    const m = a === b ? 0 : (dt * (c[k] - a[k])) / (c[0] - a[0])
    const n = c === d ? 0 : (dt * (d[k] - b[k])) / (d[0] - b[0])
    return b[k] + (c[k] - b[k]) * smooth(u) + u * (1 - u) * ((1 - u) * m - u * n)
  }
  const z = -spline(1)
  // Ease onto the steeper grade without disturbing the original clearing poses.
  const grade =
    (trailHeight(z - 0.68) +
      2 * trailHeight(z - 0.34) +
      3 * trailHeight(z) +
      2 * trailHeight(z + 0.34) +
      trailHeight(z + 0.68)) /
    9
  const height = T.MathUtils.lerp(trailHeight(z), grade, smooth((-z - 4) / 3))
  camera.position.set(path(z) + spline(2), height + spline(3), z)
  const narrow = clamp((1.59 - camera.aspect) * 1.35)
  const bias = 0.457 * (1 - smooth(t / 2.45)) + 0.055 * (1 - smooth((t - 4.1) / 1.48))
  camera.rotation.set(spline(5), spline(4) - narrow * bias, 0, 'YXZ')
  camera.fov = spline(6) + narrow * 26
  camera.updateProjectionMatrix()
}
