import * as T from 'three'
import { Batch, grid } from './forest'
import { canvas, texture, point, v, cluster, rand, sin, cos, tau, abs, ground } from './land'
import { surface } from './light'

// Draw small, veined leaves into a reusable branch atlas. The same atlas sits on curved
// sprays along the lower trunks, behind the clearing and over the outer wall.
export function ivyMap() {
  const c = canvas(512)
  for (let i = 0; i < 9; i++) {
    const x = i * 56 + 28,
      top = rand(10, 194)
    c.strokeStyle = '#483a21'
    c.lineWidth = 2.2
    c.beginPath()
    c.moveTo(x, 512)
    c.quadraticCurveTo(x + rand(-56, 56), 210, x, top)
    c.stroke()
    for (let j = 0; j < 13; j++) {
      const y = top + ((500 - top) * j) / 13,
        size = rand(16, 40)
      c.save()
      c.translate(x, y)
      c.rotate((j % 2 ? 1 : -1) * rand(0.46, 1.96))
      c.scale(size, size)
      const grad = c.createLinearGradient(-0.57, 0, 0.57, 0)
      const bright = rand(22, 49)
      grad.addColorStop(0, 'hsl(74,51%,' + bright + '%)')
      grad.addColorStop(0.52, 'hsl(86,50%,' + (bright - 11) + '%)')
      grad.addColorStop(1, 'hsl(89,44%,' + (bright - 2) + '%)')
      c.fillStyle = grad
      c.beginPath()
      c.moveTo(0, 0)
      c.bezierCurveTo(-0.7, 0.16, -0.54, -0.63, 0, -1.13)
      c.bezierCurveTo(0.35, -0.81, 0.81, 0.09, 0, 0)
      c.fill()
      c.lineWidth = 0.022
      c.strokeStyle = 'rgba(206,222,144,.62)'
      c.beginPath()
      c.moveTo(0, 0.1)
      c.lineTo(0, -1.05)
      for (let k = 1; k <= 3; k++)
        for (const s of [-1, 1]) {
          c.moveTo(0, -k * 0.18)
          c.lineTo(0.31 * s, -k * 0.18 - 0.19)
        }
      c.stroke()
      c.restore()
    }
  }
  return texture(c)
}

export function understory(scene: T.Group) {
  cluster(381, () => {
    const shrubs = new Batch(surface('LEAF', 'soil', ivyMap()), false)
    const limbs = new Batch(surface('BARK', 'bark'), false)
    function fan(
      x: number,
      y: number,
      z: number,
      a: number,
      width: number,
      height: number,
      lean: number,
    ) {
      const s = sin(a),
        c = cos(a)
      shrubs.add(
        grid(3, 3, (u, t) => {
          const dx = (u - 0.5) * width,
            k = t * lean + 0.22 * width * sin(u * 3.14)
          return [
            x + c * dx + s * k,
            y + t * height + 0.097 * sin(u * 4 + t * 2),
            z - s * dx + c * k,
            u,
            t,
            0.55 + 0.49 * t,
          ]
        }),
      )
    }
    for (let i = 0; i < 330; i++) {
      const z = rand(-19.2, 2.5),
        x = rand(-8, 8)
      if (abs(x) < 1.82 || (x > 0 && z > -8.6 && z < -2.5 && x < 6)) continue
      for (let j = 0; j < 3; j++)
        fan(x, ground(x, z) - 0.14, z, rand(0, tau), rand(0.8, 1.8), rand(0.49, 1.52), rand(0.24, 1.02))
    }
    for (const [x, z, r] of [
      [-4.11, -5.32, 1.34],
      [1.34, -10.5, 0.77],
      [-3.4, -10, 0.59],
      [7.75, -8.3, 0.87],
      [4.56, -2.4, 1.04],
    ]) {
      for (let j = 0; j < 18; j++) {
        const a = (tau * j) / 18
        const h = ground(x, z) + rand(0.48, 3.45)
        const rx = x + sin(a) * r,
          rz = z + cos(a) * r
        fan(rx, h - 0.45, rz, a, 0.4, rand(0.44, 1.73), 0.13)
        const y = h + rand(2.5, 6.42),
          length = rand(1.8, 3.83)
        const tip = v(x + sin(a) * length, y + rand(-0.52, 0.5), z + cos(a) * length)
        const curve = new T.CatmullRomCurve3([
          v(x, y, z),
          v(x + 0.64 * sin(a) * length, y + 0.4, z + 0.64 * cos(a) * length),
          tip,
        ])
        limbs.add(new T.TubeGeometry(curve, 7, rand(0.022, 0.089), 5))
        for (let k = 0; k < 6; k++) {
          const at = curve.getPointAt(rand(0.45, 1))
          fan(at.x, at.y, at.z, a + rand(-2, 2), rand(0.69, 1.32), rand(-0.78, 0.63), rand(0.27, 1.21))
        }
      }
    }
    for (const [x, z] of [
      [-1.9, -2.22],
      [-2.31, -3.28],
      [-2.8, -3.51],
      [1.91, -3.51],
      [1.35, -5.2],
      [0.56, -6.1],
      [5.56, -6.88],
    ]) {
      const p = point(x, z, 0.06)
      for (let j = 0; j < 5; j++) fan(x, p.y, z, rand(0, tau), rand(0.39, 0.71), rand(0.21, 0.46), 0.36)
    }
    // Place clumps on upward-facing facets near the lens, including flutes in the bark.
    const pos: number[] = [],
      color: number[] = [],
      uv: number[] = []
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh) || obj instanceof T.InstancedMesh) return
      const flags = obj.material.defines ?? {}
      if (!('BARK' in flags || 'ROCK' in flags || 'LANTERN' in flags)) return
      obj.updateWorldMatrix(true, false)
      const g = obj.geometry,
        p = g.attributes.position,
        n = g.attributes.normal
      const at = v(),
        N = v()
      for (let i = 0; i < p.count; i += 2) {
        at.fromBufferAttribute(p, i).applyMatrix4(obj.matrixWorld)
        if (at.y > 3.6 || at.z < -11 || at.z > 1.4 || abs(at.x) > 5) continue
        N.fromBufferAttribute(n, i).transformDirection(obj.matrixWorld)
        const patch = sin(at.x * 8 + sin(at.z * 5)) + cos(at.y * 8 + at.z * 3)
        if (N.y < -0.03 || patch + N.y * 1.5 < 0.6) continue
        for (let j = 0; j < 6; j++) {
          const h = rand(0.013, 0.066),
            x = at.x + rand(-0.036, 0.036),
            z = at.z + rand(-0.035, 0.035)
          const dx = rand(-0.016, 0.016),
            dz = rand(-0.019, 0.019)
          pos.push(
            x + dx,
            at.y - 0.018,
            z + dz,
            x - dx,
            at.y - 0.017,
            z - dz,
            x + h * N.x,
            at.y + h,
            z + h * N.z,
          )
          const shade = rand(0.53, 1.13)
          color.push(0.095, 0.135, 0.025, 0.12, 0.133, 0.037, 0.49 * shade, 0.6 * shade, 0.09)
          uv.push(0, 0, 1, 0, 0.5, 0.03)
        }
      }
    })
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.computeVertexNormals()
    scene.add(new T.Mesh(geo, surface('GRASS')))
    limbs.flush(scene)
    shrubs.flush(scene)
  })
}
