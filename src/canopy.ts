import * as T from 'three'
import { grid } from './forest'
import { surface } from './light'
import { canvas, cluster, rand, sin, cos, tau, texture } from './land'

// A spray of cedar branchlets. The trunk end is at the bottom of the map.
function needles() {
  const c = canvas(512)
  c.lineCap = 'round'
  function twig(x: number, y: number, a: number, length: number, level: number) {
    const bend = rand(-0.16, 0.16)
    const count = level === 0 ? 10 : 8
    for (let k = 0; k < count; k++) {
      const t = k / count
      const dir = a + bend * t
      const dx = (length * cos(dir)) / count,
        dy = (length * sin(dir)) / count
      c.strokeStyle =
        level === 2
          ? '#473822'
          : level === 1
            ? '#43542a'
            : 'hsl(' + rand(72, 121) + ',34%,' + rand(24, 51) + '%)'
      c.lineWidth = (1 - t * 0.72) * [2.7, 4, 9][level]
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + dx, y + dy)
      c.stroke()
      x += dx
      y += dy
      if (level === 2 && k < 1) continue
      for (const sign of [-1, 1]) {
        const side = dir + sign * rand(0.57, 1.13)
        if (level > 0) {
          twig(x, y, side, length * rand(0.24, 0.49) * (1 - 0.78 * t * t), level - 1)
        } else {
          const l = rand(5, 12) * (1 - 0.54 * t)
          c.lineWidth = rand(1.7, 3.6)
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + l * cos(side), y + l * sin(side))
          c.stroke()
        }
      }
    }
  }
  twig(256, 511, -Math.PI / 2, 448, 2)
  const map = texture(c)
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  map.anisotropy = 2
  return map
}

// Each instanced bough has a curved woody spine and two folded sprays.
// Keep their bases on the same axis as the leaning trunk at each height.
export class Canopy {
  private branches: T.Matrix4[] = []
  private shades: T.Color[] = []
  add(x: number, y: number, z: number, dx: number, dz: number, h: number, r: number) {
    cluster(Math.floor(x * 21717 + z * 397 + h * 97), () => {
      const count = r > 0.5 ? 34 : 25
      const depth = Math.min(h * 0.48, rand(6, 10) + r * 2)
      const breadth = rand(1.85, 2.62) + Math.min(1, r) * 1.95
      const phase = rand(0, tau)
      const branch = new T.Object3D()
      for (let i = 0; i < count; i++) {
        const u = (i + rand(0, 0.55)) / count
        const along = 1 - (depth * (1 - u)) / h
        const a = phase + i * 2.39996 + rand(-0.34, 0.34)
        const length = breadth * (1 - 0.67 * u * u) * rand(0.74, 1.21)
        branch.position.set(x + dx * along, y + h * along, z + dz * along)
        branch.rotation.set(
          0.26 - u * 0.54 - u ** 6 * 0.83 + rand(-0.24, 0.24),
          a,
          rand(-0.44, 0.44),
          'YXZ',
        )
        branch.scale.set(length * rand(0.8, 1.11), length, length)
        branch.updateMatrix()
        this.branches.push(branch.matrix.clone())
        const gain = rand(0.63, 0.96) * (0.81 + u * 0.37)
        this.shades.push(new T.Color(gain * 0.83, gain, gain * 0.84))
      }
    })
  }
  flush(scene: T.Object3D) {
    const curve = (t: number) => 0.073 * t * t - 0.041 * sin(t * Math.PI)
    const spine = grid(5, 4, (u, t) => {
      const w = 0.029 * (1 - t * 0.98)
      return [w * cos(tau * u), curve(t) + w * sin(tau * u), t, u, t, 0.58]
    })
    const wood = new T.InstancedMesh(spine, surface('BARK', 'bark'), this.branches.length)
    const foliage = new T.InstancedMesh(
      grid(2, 4, (u, t) => {
        const x = (u - 0.5) * 0.99
        return [x, curve(t) - x * x * 0.83, t, u, t, 0.61 + 0.72 * t]
      }),
      surface('LEAF', 'soil', needles()),
      this.branches.length * 2,
    )
    const fold = new T.Matrix4().makeRotationZ(1.19).scale(new T.Vector3(0.52, 1, 1))
    this.branches.forEach((matrix, i) => {
      wood.setMatrixAt(i, matrix)
      foliage.setMatrixAt(i * 2, matrix)
      foliage.setMatrixAt(i * 2 + 1, new T.Matrix4().multiplyMatrices(matrix, fold))
      foliage.setColorAt(i * 2, this.shades[i])
      foliage.setColorAt(i * 2 + 1, this.shades[i])
    })
    scene.add(wood, foliage)
  }
}
