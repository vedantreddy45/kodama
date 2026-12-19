import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { surface } from './light'
import { Batch, grid } from './forest'
import { rand, path, pi, tau, cos, sin, v, ground, abs, point, canvas, texture, shadow } from './land'

// Hand-drawn branch sprites are layered on pitched sprays in the crowns.
export function spray() {
  const g = canvas(512)
  function stick(x: number, y: number, a: number, len: number, level: number) {
    const ex = x + len * cos(a),
      ey = y + len * sin(a)
    g.strokeStyle = '#362a1e'
    g.lineWidth = level * 1.2 + 0.62
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo((x + ex) / 2, (y + ey) / 2 + len * 0.08, ex, ey)
    g.stroke()
    for (let i = 0; i < 7; i++) {
      const t = 0.22 + 0.117 * i,
        xx = x + (ex - x) * t,
        yy = y + (ey - y) * t + len * 0.16 * t * (1 - t)
      const dir = a + (i % 2 ? 1 : -1) * rand(0.45, 1.12)
      if (level > 0) {
        stick(xx, yy, dir, len * rand(0.29, 0.46), level - 1)
        continue
      }
      const l = rand(15, 34)
      g.save()
      g.translate(xx, yy)
      g.rotate(dir)
      g.fillStyle = 'hsl(' + rand(62, 103) + ', ' + rand(31, 68) + '%, ' + rand(17, 52) + '%)'
      g.beginPath()
      g.moveTo(0, 0)
      g.quadraticCurveTo(l * 0.46, -l * 0.44, l, 0)
      g.quadraticCurveTo(l * 0.41, l * 0.38, 0, 0)
      g.fill()
      g.strokeStyle = 'rgba(215,230,140,.5)'
      g.lineWidth = 0.65
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(l, 0)
      g.stroke()
      g.restore()
    }
  }
  stick(259, 511, -1.59, 333, 2)
  return texture(g)
}
export async function ferns(scene: T.Group) {
  const models = await new GLTFLoader().loadAsync('./assets/fern.gltf')
  const fern = surface('FERN', 'fern')
  for (const source of models.scene.children as T.Mesh[]) {
    const mesh = new T.InstancedMesh(source.geometry, fern, 39),
      o = new T.Object3D()
    let i = 0
    function one(x: number, z: number, size: number) {
      o.position.copy(point(x, z, -0.045))
      o.rotation.set(rand(-0.17, 0.17), rand(0, tau), rand(-0.21, 0.21))
      o.scale.setScalar(size)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      mesh.setColorAt(i++, new T.Color(rand(0.85, 1.2), rand(0.93, 1.28), rand(0.73, 0.91)))
      shadow(x, z, 0.58 * size, 0.58 * size, 0.65)
    }
    if (source === models.scene.children[0]) {
      one(-1.47, -2.02, 2.17)
      one(-1.54, -2.85, 1.22)
      one(1.53, -2.28, 2.01)
      one(1.68, -4.27, 1.32)
      one(-2.09, -5.77, 1.45)
      one(0.58, -6.1, 1.13)
      one(2.76, -5.45, 1.27)
    }
    while (i < mesh.instanceMatrix.count) {
      const z = rand(-19, 3)
      const x = path(z) + (rand() > 0.5 ? 1 : -1) * rand(1.18, 6.7)
      if (x > 1.8 && x < 6.5 && z < -3 && z > -8.5) continue
      one(x, z, rand(0.64, 1.75))
    }
    scene.add(mesh)
  }
}

export function plants(scene: T.Group) {
  const leaves = new Batch(surface('LEAF', 'soil', spray()), false)
  function branch(x: number, y: number, z: number, r: number, angle: number, slant: number) {
    if (x > 1 && z > -7.1 && z < -1.5 && y < 4.4) return
    if (z < -15.5 && abs(x) < 6.8) return
    const c = cos(angle),
      s = sin(angle)
    const card = grid(2, 3, (u, t) => {
      const dx = (u - 0.5) * r,
        dz = r * t * cos(slant)
      return [
        x + dx * c + dz * s,
        y + r * (t * sin(slant) + 0.11 * sin(pi * t) + 0.18 * (u - 0.5)),
        z + dz * c - dx * s,
        u,
        t,
        0.56 + 0.53 * t,
      ]
    })
    card.computeBoundingBox()
    const bounds = card.boundingBox!
    if (
      bounds.max.x > 1 &&
      bounds.min.x < 5.91 &&
      bounds.max.z > -7.35 &&
      bounds.min.z < -0.65 &&
      bounds.min.y < 3.26
    )
      return
    leaves.add(card)
  }
  for (let i = 0; i < 1080; i++) {
    const x = rand(-17, 17),
      z = rand(-28, 12)
    const y = ground(x, z) + rand(4.8, 13)
    if (x > 1 && x < 9 && z > -12 && z < -3 && y < 8) continue
    branch(x, y, z, rand(2.6, 6.5), rand(0, tau), rand(-0.68, 0.46))
  }
  for (let i = 0; i < 1330; i++) {
    const x = rand(-13, 13),
      z = rand(-26, 9)
    if (abs(x - path(z)) < 2.32 && z > -20 && z < 3) continue
    if (x > 0 && x < 7.4 && z > -10.5 && z < 2) continue
    if (x < 0 && x > -5.2 && z > -6 && z < 1) continue
    branch(x, ground(x, z) - 0.2, z, rand(1, 3.48), rand(0, tau), rand(0.39, 1.44))
  }
  // Drooping maple boughs frame the light over the animals.
  for (let i = 0; i < 8; i++)
    branch(
      4.6 + rand(-0.55, 0.55),
      rand(5.4, 6.7),
      rand(-5.4, -2.4),
      rand(2.4, 4),
      rand(-1.94, -0.9),
      rand(-0.4, 0.2),
    )
  for (let i = 0; i < 190; i++) {
    const side = i % 2 ? 1 : -1
    const x = side * rand(2.6, 6),
      z = rand(-18, -7)
    branch(x, ground(x, z) + rand(1.2, 4.9), z, rand(1.5, 3.4), rand(-2, 2), rand(-0.53, 0.92))
  }
  leaves.flush(scene)
  const pos: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    ix: number[] = []
  function blade(
    x: number,
    y: number,
    z: number,
    a: number,
    r: number,
    h: number,
    w: number,
    tint: number[],
    litter = false,
  ) {
    const idx = pos.length / 3
    for (let j = 0; j <= 3; j++) {
      const t = j / 3,
        dx = r * t * t,
        dy = h * (t + 0.26 * sin(t * pi)),
        size = w * (j === 3 ? 0.02 : j === 0 ? 0.19 : 1)
      for (const k of [-1, 1]) {
        const b = k * size
        pos.push(x + cos(a) * dx - sin(a) * b, y + dy + b * 0.23, z + sin(a) * dx + cos(a) * b)
        uv.push((1 + k) / 2, litter ? 0 : t)
        const factor = litter ? 1 : 0.24 + 0.76 * t
        colors.push(tint[0] * factor, tint[1] * factor, tint[2] * factor)
      }
      const n = idx + 2 * j
      if (j) ix.push(n - 2, n - 1, n, n, n - 1, n + 1)
    }
  }
  for (let i = 0; i < 3150; i++) {
    const z = rand(-19, 3),
      x = path(z) + rand(-7.4, 7.4)
    if (abs(x - path(z)) < rand(0.84, 1.25)) continue
    let h = rand(0.065, 0.39)
    if (x > 1 && x < 6 && z > -8 && z < -4) h *= 0.45
    const y = ground(x, z) - 0.04,
      tint = [rand(0.28, 0.43), rand(0.4, 0.6), rand(0.06, 0.21)]
    for (let j = 0; j < 7; j++)
      blade(
        x,
        y,
        z,
        (tau * j) / 7,
        h * rand(0.31, 1.35),
        h * rand(0.4, 1.2),
        h * rand(0.026, 0.142),
        tint,
      )
  }
  for (let i = 0; i < 1670; i++) {
    const z = rand(-18, 3),
      x = path(z) + rand(-2.4, 2.4)
    const a = rand(0, tau),
      r = rand(0.045, 0.118)
    const tint = [rand(0.38, 0.89), rand(0.15, 0.38), 0.056]
    const y = ground(x, z) + 0.02
    for (let j = -2; j <= 2; j++)
      blade(x, y, z, a + j * 0.6, r * (1 - 0.14 * abs(j)), rand(0.009, 0.038), 0.015, tint, true)
  }
  for (let i = 0; i < 930; i++) {
    const x = rand(1.86, 6.11),
      z = rand(-8.35, -4.9)
    const h = rand(0.036, 0.16),
      y = ground(x, z) - 0.018
    for (let j = 0; j < 5; j++)
      blade(
        x,
        y,
        z,
        (tau * j) / 5,
        h * rand(0.36, 1.12),
        h * rand(0.65, 1.19),
        h * 0.066,
        [0.49, 0.56, 0.16],
      )
  }
  const geo = new T.BufferGeometry()
  for (const [k, a, n] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ] as const)
    geo.setAttribute(k, new T.Float32BufferAttribute(a, n))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  scene.add(new T.Mesh(geo, surface('GRASS')))
}

export function fireflies(scene: T.Scene) {
  const points = []
  for (let i = 0; i < 600; i++) {
    const x = rand(-7, 7),
      z = rand(-19, 3)
    points.push(x, ground(x, z) + rand(0.16, 4.5), z)
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { time: { value: 0 }, night: { value: 0 }, scale: { value: 1 } },
    vertexShader: `
   uniform float time,night,scale;
   varying float bright;
   void main(){
    vec3 p=position;
    float a=p.x*35.+p.z*139.;
    p+=vec3(sin(time*.64+a),sin(time*.39+a),cos(time*.5+a))*.25;
    vec4 q=modelViewMatrix*vec4(p,1.);
    bright=pow(.5+.5*sin(time*1.3+a),4.)*smoothstep(.3,1.4,-q.z);
    gl_Position=projectionMatrix*q;
    gl_PointSize=clamp(scale*(14.+night*65.)/(-q.z),1.,24.);
   }`,
    fragmentShader: `
   uniform float night;
   varying float bright;
   void main(){
    float d=length(gl_PointCoord-.5);
    float f=exp(-d*d*125.)+.26*exp(-d*d*17.);
    gl_FragColor=vec4(1.,.84,.37,bright*f*(.68+night));
   }`,
  })
  scene.add(new T.Points(geom, mat))
  return (t: number, n: number, h: number) => {
    mat.uniforms.time.value = t
    mat.uniforms.night.value = n
    mat.uniforms.scale.value = h / 860
  }
}

// A near bough with individual palmate maple leaves, silhouetted against the opening.
export function maple(scene: T.Group) {
  const wood = surface('BARK', 'bark')
  const geometry = new T.BufferGeometry(),
    p: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    ix: number[] = []
  const leafMat = surface('GRASS')
  function leaf(origin: T.Vector3, angle: number, len: number) {
    const hue = rand(0.77, 1.24)
    for (let j = -2; j <= 2; j++) {
      const a = angle + j * 0.56,
        r = len * (1 - 0.137 * abs(j))
      const lobe = v(cos(a), rand(-0.89, -0.44), sin(a)).normalize()
      const axis = v(-sin(a), 0.4, cos(a)).normalize()
      const k = p.length / 3
      for (let i = 0; i < 5; i++) {
        const t = i / 4
        for (let w = -1; w <= 1; w++) {
          const b = r * 0.178 * w * [0.06, 0.86, 1, 0.66, 0][i]
          const pt = origin
            .clone()
            .addScaledVector(lobe, r * t)
            .addScaledVector(axis, b)
          pt.y += r * (0.17 * sin(pi * t) - abs(w) * 0.055)
          const f = hue * (w === 0 ? 1.21 : 1)
          p.push(pt.x, pt.y, pt.z)
          colors.push(0.35 * f, 0.53 * f, 0.093 * f)
          uv.push(w * 0.5 + 0.5, t * 0.12)
          if (i > 0 && w !== 0) {
            const h = k + i * 3 + w + 1
            ix.push(h - 3, h - w - 3, h, h, h - w - 3, h - w)
          }
        }
      }
    }
  }
  function twig(a: T.Vector3, b: T.Vector3, r: number, depth: number) {
    const mid = a.clone().lerp(b, 0.55)
    mid.y -= r * 1.35
    const curve = new T.CatmullRomCurve3([a, mid, b])
    scene.add(new T.Mesh(new T.TubeGeometry(curve, 6, r, 6, false), wood))
    for (let i = 1; i <= 6; i++) {
      const at = curve.getPoint(i / 6)
      if (depth) {
        const tip = at
          .clone()
          .add(v(rand(-0.61, -0.22), rand(-0.13, 0.19), rand(0.4, 1.24) * (i % 2 ? -1 : 1)))
        twig(at, tip, r * 0.34, depth - 1)
      } else for (let k = 0; k < 3; k++) leaf(at, pi + k * 2.1 + rand(-0.43, 0.43), rand(0.12, 0.22))
    }
  }
  twig(v(5.6, 3.79, -3.4), v(1.34, 3.04, -4.61), 0.023, 2)
  for (const [key, arr, stride] of [
    ['position', p, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ] as const)
    geometry.setAttribute(key, new T.Float32BufferAttribute(arr, stride))
  geometry.setIndex(ix)
  geometry.computeVertexNormals()
  scene.add(new T.Mesh(geometry, leafMat))
}
