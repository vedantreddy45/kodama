import * as T from 'three'

let seed = 41218
export function rand(min = 0, max = 1) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return min + ((max - min) * seed) / 4294967296
}
export const pi = Math.PI,
  tau = 2 * pi,
  { sin, cos, exp, abs, pow, hypot } = Math
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export function smooth(x: number) {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
// World units are metres. The path winds toward negative Z.
export function path(z: number) {
  return (
    (1 - smooth((-z - 16) / 5)) *
    (-0.19 + 0.67 * sin(0.26 * z) + 0.94 * sin(0.55 * z) * smooth((-z - 4) / 8))
  )
}
export function base(z: number): number {
  if (z < -16) return base(-16) + Math.min(-z - 16, 7) * 0.31 + Math.max(0, -z - 23) * 0.071
  return -0.098 * z + 0.085 * sin(z * 0.78) + 0.12 * sin(0.41 * z)
}
export const ascent = { foot: 24, top: 35.2, steps: 34, landing: 10.75, gate: 35.95 }
export function trailHeight(z: number) {
  if (-z < ascent.foot) return base(z)
  const foot = base(-ascent.foot)
  return foot + (ascent.landing - foot) * clamp((-z - ascent.foot) / (ascent.top - ascent.foot))
}
export function ground(x: number, z: number) {
  const d = abs(x - path(z))
  const side = smooth((d - 0.75) * 0.64)
  const ridge = smooth((d - 4) / 6) * (0.92 + 0.6 * sin(z * 0.5) + 0.4 * sin(x))
  const rise =
    0.24 +
    0.16 * sin(x * 1.3 + z * 0.65) +
    0.12 * sin(z * 1.61 - x * 0.88) +
    0.058 * sin(z * 3.5 + x * 2.3)
  return (
    base(z) +
    side * rise +
    ridge +
    0.019 * sin(x * 6 + z * 2) * cos(z * 4 - x * 3) +
    0.008 * sin(x * 19 - z * 11)
  )
}
export const point = (x: number, z: number, h = 0) => v(x, ground(x, z) + h, z)
export function canvas(size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return c.getContext('2d')!
}
export function texture(ctx: CanvasRenderingContext2D) {
  const map = new T.CanvasTexture(ctx.canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}
// A soft world-space contact field beneath scattered props.
const shade = canvas(1024)
shade.fillStyle = 'white'
shade.fillRect(0, 0, 1024, 1024)
export const contact = texture(shade)
export function shadow(x: number, z: number, rx: number, rz: number, strength = 0.8) {
  shade.save()
  shade.translate(512 + 32 * x, 512 + 32 * (z + 8))
  shade.scale(32 * rx, 32 * rz)
  const g = shade.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, 'rgba(0,0,0,' + strength + ')')
  g.addColorStop(0.46, 'rgba(0,0,0,' + strength * 0.68 + ')')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  shade.fillStyle = g
  shade.fillRect(-1, -1, 2, 2)
  shade.restore()
}
export function noiseMap() {
  const ctx = canvas(512)
  for (let n = 4; n <= 512; n *= 2) {
    const c = canvas(n),
      im = c.createImageData(n, n)
    for (let i = 0; i < im.data.length; i += 4) {
      im.data[i] = rand(0, 256)
      im.data[i + 1] = rand(0, 256)
      im.data[i + 2] = rand(0, 256)
      im.data[i + 3] = 255
    }
    c.putImageData(im, 0, 0)
    ctx.globalAlpha = n === 4 ? 1 : n === 8 ? 0.55 : 0.29
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) ctx.drawImage(c.canvas, i * 512, j * 512, 512, 512)
  }
  return texture(ctx)
}

// Isolate new clusters from the seeded layout of the rest of the forest.
export function cluster(seed0: number, build: () => void) {
  const previous = seed
  seed = seed0
  try {
    build()
  } finally {
    seed = previous
  }
}
