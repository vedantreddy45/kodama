import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { ground, shadow, sin, smooth, v } from './land'
import { surface } from './light'

// Deer walk, LostBoyz2078, CC BY 4.0. See public/CREDITS.txt.
// The two rigs share geometry and maps, but have independent bones and poses.
export async function herd(woods: T.Group) {
  const { scene } = await new GLTFLoader().loadAsync('./assets/deer.gltf')
  const body = scene.getObjectByName('Object_7') as T.SkinnedMesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >
  const { map, normalMap } = body.material
  map!.colorSpace = T.NoColorSpace
  const coat = surface('FUR', 'bark', map!)
  coat.uniforms.nmap.value = normalMap
  function place(x: number, z: number, size: number, young: boolean) {
    const model = clone(scene)
    model.getObjectByName('Object_10')!.visible = false
    const mesh = model.getObjectByName('Object_7') as T.SkinnedMesh
    mesh.material = coat
    mesh.frustumCulled = false
    model.updateMatrixWorld()
    // Authors may export arbitrary bone axes. Express rotations in bind-space model axes.
    function joint(name: string) {
      const bone = model.getObjectByName(name)!
      const q = bone.quaternion.clone()
      const world = bone.parent!.getWorldQuaternion(new T.Quaternion())
      const local = world.clone().invert(),
        delta = new T.Quaternion()
      const e = new T.Euler(0, 0, 0, 'YZX')
      return (pitch: number, yaw = 0, roll = 0) => {
        delta.setFromEuler(e.set(roll, yaw, pitch))
        bone.quaternion.copy(local).multiply(delta).multiply(world).multiply(q)
      }
    }
    const neck = joint('Bip01Neck_8'),
      mid = joint('Bip01Neck1_9'),
      tip = joint('Bip01Neck2_10'),
      head = joint('Bip01Head_11')
    const left = joint('Bone_EarL_01_14'),
      right = joint('Bone_EarR_01_16'),
      tail = joint('Bip01Tail_44')
    const axis = new T.Group()
    woods.add(axis)
    axis.add(model)
    model.position.x = 21
    model.getObjectByName('Bip01Tail_44')!.scale.multiplyScalar(0.27)
    model.getObjectByName('Bip01Neck_8')!.scale.x *= young ? 1.02 : 1.09
    joint('Bip01LUpperArm_25')(0.151)
    joint('Bip01RUpperArm_29')(-0.163)
    joint('Bip01LThigh_33')(0.18)
    joint('Bip01RThigh_38')(-0.19)
    axis.rotation.y = young ? 3.41 : -0.27
    axis.scale.setScalar(size * 0.0066)
    axis.position.copy(v(x, ground(x, z) - 0.048, z))
    shadow(x, z, size * 1.14, 0.59 * size, 0.97)
    for (const foot of [-0.51, 0.37])
      shadow(x + foot * size, z + 0.23 * foot * size, 0.26 * size, 0.29 * size, 0.82)
    return (time: number, up: number, turn: number) => {
      const listen = smooth((time - 7.1) / 1.1) * (1 - smooth((time - 9) / 1.2))
      const lower = young
        ? 0.58 + 0.055 * sin(time * 2.39) - 0.29 * listen - 0.37 * turn
        : 1.01 * (1 - up) + 0.065 * sin(time * 2.1) * up
      const swivel = young
        ? 0.21 + 0.083 * sin(time * 1.33) + 0.41 * listen
        : (-1.94 + 3.44 * turn + 0.105 * sin(time * 1.57)) * up
      neck(0.1 - 0.77 * lower + 0.012 * sin(time * 2.85), swivel * 0.27)
      mid(0.107 - 0.31 * lower, swivel * 0.17)
      tip(0.061 - 0.12 * lower, swivel * 0.19)
      head(
        -0.26 + 0.187 * lower + 0.047 * sin(time * 1.69),
        swivel * 0.37 + 0.055 * sin(time * 2.91) + (young ? 0 : 0.22 * sin(Math.PI * turn)),
        0.053 * sin(time * 1.41),
      )
      left(0.081, 0.15 + 0.34 * Math.max(0, sin(time * 2.38)) ** 12)
      right(0.012, -0.14 - 0.43 * Math.max(0, sin(time * 3.14)) ** 15)
      tail(0.12 * sin(time * 1.63), 0.42 * Math.max(0, sin(time * 2.63)) ** 9)
    }
  }
  const doe = place(3.1, -6.52, 1.035, false),
    fawn = place(5.21, -6.46, 0.73, true)
  return (t: number, up: number, turn: number) => {
    doe(t, up, turn)
    fawn(t + 3, up, turn)
  }
}
