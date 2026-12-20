import { understory } from './understory'
import './style.css'
import * as T from 'three'
import { herd } from './deer'
import { ascent, trailHeight, path, smooth, contact } from './land'
import { forest } from './forest'
import { ferns, plants, fireflies, maple } from './green'
import { loadMaps, finish, bake, night, time, lampLight } from './light'
import { frame, duration, fortView } from './camera'
import { fortress } from './fort'
import { Sound } from './score'

const el = (id: string) => document.getElementById(id)!
const canvas = el('world') as HTMLCanvasElement
const query = new URLSearchParams(location.search)
const limit = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))

async function start() {
  const assets = (window as Window & { kodamaAssets?: Record<string, string> }).kodamaAssets
  if (assets) T.DefaultLoadingManager.setURLModifier((url) => assets[url] ?? url)
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  })
  const gl = renderer.getContext(),
    info = gl.getExtension('WEBGL_debug_renderer_info')
  const soft =
    info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const still = query.has('shot')
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(52, 1, 0.045, 166)
  const sound = new Sound()
  document.addEventListener('visibilitychange', () => sound.visibility())
  let scale = soft && !still ? 0.52 : Math.min(devicePixelRatio, 1.55)
  function resize() {
    renderer.setPixelRatio(Math.min(scale, 2048 / innerWidth))
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize', resize)
  await loadMaps()
  const woods = new T.Group()
  scene.add(woods)
  const lamps = forest(woods)
  plants(woods)
  await ferns(woods)
  maple(woods)
  const deer = await herd(woods)
  understory(woods)
  const keep = fortress(scene)
  contact.needsUpdate = true
  bake(renderer, scene)
  const motes = fireflies(scene)
  const draw = finish(renderer, camera, !!soft && !still)
  const light = new T.Color(0.26, 0.36, 0.39),
    dark = new T.Color(0.05, 0.12, 0.22)
  scene.background = new T.Color()
  const play = el('play'),
    audio = el('audio'),
    moon = el('moon'),
    dialog = document.querySelector('dialog')!
  const keys = new Set<string>()
  let selected = false,
    running = false,
    walking = false,
    muted = false,
    hidden = still,
    hideTimer = 0
  let cursor = still ? limit(Number(query.get('shot')), 0, duration) : -1
  let goal = Number(query.has('night'))
  night.value = goal
  const touch = { x: 0, y: 0 },
    pointers = new Map<number, { x: number; y: number; move: boolean }>()
  function hud() {
    clearTimeout(hideTimer)
    document.body.classList.toggle('hidden', hidden)
    if (!hidden && (running || walking))
      hideTimer = window.setTimeout(() => document.body.classList.add('hidden'), 2300)
  }
  function controls() {
    const label = running
      ? 'Pause'
      : walking || selected || cursor >= duration
        ? 'Replay'
        : cursor < 0
          ? 'Play film'
          : 'Resume'
    play.querySelector('span')!.textContent = label
    play
      .querySelector('path')!
      .setAttribute('d', running ? 'M5 4H10V20H5ZM14 4H19V20H14Z' : 'M6 3L21 12 6 21Z')
    play.setAttribute('aria-label', label)
    moon.setAttribute('aria-pressed', String(!!goal))
    audio.setAttribute('aria-pressed', String(sound.enabled))
    el('waves').setAttribute(
      'd',
      sound.enabled ? 'M16 8Q20 12 16 16M19 5Q25 12 19 19' : 'M17 10L21 14M21 10L17 14',
    )
    hud()
  }
  function film(reset = false) {
    if (reset || walking || selected || cursor < 0 || cursor >= duration) {
      selected = false
      sound.reset()
      cursor = time.value = 0
      running = true
      walking = false
      keys.clear()
    } else running = !running
    if (running && !muted) sound.play()
    else sound.pause()
    controls()
  }
  function walk() {
    if (walking) return
    walking = true
    running = false
    if (!muted) sound.play()
    controls()
  }
  play.onclick = () => film()
  moon.onclick = () => {
    goal = 1 - goal
    controls()
  }
  audio.onclick = () => {
    muted = sound.enabled
    if (muted) sound.mute()
    else if (running) sound.play()
    else if (walking || cursor < 0 || selected || cursor >= duration) sound.play()
    else sound.enabled = true
    controls()
  }
  el('full').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
  if (!document.fullscreenEnabled) el('full').hidden = true
  el('help').onclick = () => {
    if (running) film()
    dialog.showModal()
  }
  el('close').onclick = () => dialog.close()
  function jump(chapter: number) {
    running = walking = false
    selected = chapter !== 0
    cursor = [-1, fortView, duration][chapter]
    time.value = Math.max(0, cursor)
    sound.pause()
    sound.reset()
    keys.clear()
    controls()
  }
  el('chapter').onclick = () => jump((Number(el('chapter').dataset.index || 0) + 1) % 3)
  addEventListener('keydown', (e) => {
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    const k = e.code
    if (k === 'Space') {
      e.preventDefault()
      film()
    }
    if (k === 'KeyR') film(true)
    if (/^Digit[1234]$/.test(k)) jump(Math.min(2, Number(k.slice(-1)) - 1))
    if (k === 'KeyN') moon.click()
    if (k === 'KeyM') audio.click()
    if (k === 'KeyF') el('full').click()
    if (k === 'Slash') el('help').click()
    if (k === 'KeyH') {
      hidden = !hidden
      hud()
    }
    if (/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(k)) {
      e.preventDefault()
      walk()
      keys.add(k)
    }
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', () => keys.clear())
  addEventListener('pointermove', hud)
  canvas.onpointerdown = (e) => {
    hidden = false
    hud()
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      move: e.pointerType === 'touch' && e.clientX < innerWidth * 0.45,
    })
  }
  canvas.onpointermove = (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    if (!dx && !dy) return
    walk()
    if (p.move) {
      touch.x = limit(dx / 62, -1, 1)
      touch.y = limit(dy / 62, -1, 1)
    } else {
      camera.rotation.y -= dx * 0.0034
      camera.rotation.x = limit(camera.rotation.x - dy * 0.0034, -1.19, 1.26)
      p.x = e.clientX
      p.y = e.clientY
    }
  }
  canvas.onlostpointercapture = (e) => {
    if (pointers.get(e.pointerId)?.move) touch.x = touch.y = 0
    pointers.delete(e.pointerId)
  }
  function move(dt: number) {
    const key = (k: string) => Number(keys.has(k))
    const r = camera.rotation,
      p = camera.position
    r.y += (key('ArrowLeft') - key('ArrowRight')) * dt * 1.22
    r.x = limit(r.x + (key('ArrowUp') - key('ArrowDown')) * dt, -1.19, 1.26)
    const f = key('KeyW') - key('KeyS') - touch.y,
      d = key('KeyD') - key('KeyA') + touch.x
    const step = (dt * 2.85) / Math.max(1, Math.hypot(f, d))
    const nextZ = p.z - step * (Math.cos(r.y) * f + Math.sin(r.y) * d)
    const x = p.x + step * (Math.cos(r.y) * d - Math.sin(r.y) * f)
    p.z = limit(nextZ, -ascent.gate - 3.5, 1.5)
    const width = 0.68 + smooth((-p.z - 20) / 4) * 0.85 - smooth((-p.z - 33) / 2) * 0.32
    p.x = limit(x, path(p.z) - width, path(p.z) + width)
    p.y += (trailHeight(p.z) + 1.54 - p.y) * (1 - Math.exp(-dt * 6))
    camera.fov += (52 - camera.fov) * (1 - Math.exp(-dt * 3))
    camera.updateProjectionMatrix()
  }
  function render() {
    const seconds = Math.max(0, cursor)
    if (!walking) frame(camera, seconds)
    if (still && query.has('yaw')) {
      camera.rotation.set(Number(query.get('pitch')), Number(query.get('yaw')), 0, 'YXZ')
      camera.fov = 52
      camera.updateProjectionMatrix()
    }
    const t = time.value,
      n = night.value
    deer(t + 3.6, 1, smooth((seconds - 3.59) / 1.46))
    lampLight.value = Math.max(n, smooth((seconds - 4.73) / 0.54))
    keep(t, camera)
    lamps(seconds, n)
    motes(t, n, canvas.height)
    ;(scene.background as T.Color).lerpColors(light, dark, n)
    draw(scene)

    // The chapter label follows the camera, never the other way around.
    const chapter = camera.position.z <= -ascent.gate ? 2 : camera.position.z <= -14 ? 1 : 0
    const title = ['The Ancient Forest', 'The Fallen Fortress', 'The Upper Courtyard'][chapter]
    const heading = document.querySelector('h1')!
    if (heading.textContent !== title) {
      heading.textContent = title
      el('chapter').dataset.index = String(chapter)
      el('chapter').lastChild!.textContent = [' I', ' II', ' III'][chapter]
    }
  }
  if (still) time.value = cursor
  controls()
  render()
  document.body.dataset.ready = 'true'
  el('loader').remove()
  if (still) {
    // Frame-accurate capture for offline editions of the same take.
    addEventListener('kodama-shot', (e) => {
      cursor = limit((e as CustomEvent<number>).detail, 0, duration)
      time.value = cursor
      render()
    })
    return
  }
  let previous = 0,
    total = 0,
    count = 0
  function tick(now: number) {
    const elapsed = previous ? (now - previous) / 1000 : 0
    const dt = Math.min(elapsed, 0.12)
    previous = now
    if (document.hidden || dialog.open) return
    time.value += dt
    if (walking) move(dt)
    if (running) {
      for (const cue of [2.04, 17.38, 26.65]) {
        if (cursor < cue && cursor + dt >= cue) sound.bell()
      }
      for (const cue of [4.73, 8.44, 12.71]) {
        if (cursor < cue && cursor + dt >= cue) sound.note(784, 783, 0, 2.44, 0.019, -0.44)
      }
      cursor = Math.min(cursor + dt, duration)
      if (cursor >= duration) {
        sound.pause()
        running = false
        walking = false
        controls()
      }
    }
    night.value += limit(goal - night.value, -dt * 0.52, dt * 0.52)
    sound.ambience(time.value, night.value)
    render()
    if (elapsed > 0) {
      total += elapsed
      count++
      if (count >= 32) {
        if (total / count > 0.038 && scale > 0.63) {
          scale = Math.max(0.63, scale * 0.83)
          resize()
        }
        total = count = 0
      }
    }
  }
  renderer.setAnimationLoop(tick)
}
start().catch((error) => {
  console.error(error)
  el('loader').textContent = 'Unable to load the forest. Check WebGL 2 and reload.'
})
