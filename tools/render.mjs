// Optional offline film export. Use the portable build as the only visual source.
import { chromium } from 'playwright-core'
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'

const night = process.env.NIGHT === '1'
const temp = night ? 'renders/night' : 'renders'
mkdirSync(temp, { recursive: true })
const samples = process.argv.slice(2).map(Number)
const width = Number(process.env.WIDTH || 1920)
const fps = 24
const frames = 30 * fps
if (!process.env.ENCODE_ONLY) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=gl'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width, height: Math.round((width * 9) / 16) },
    })
    let failed = false
    page.on('pageerror', (e) => {
      failed = true
      console.error(e)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        failed = true
        console.error(m.text())
      }
    })
    const url = pathToFileURL('Kodama.html')
    url.searchParams.set('shot', '0')
    if (night) url.searchParams.set('night', '1')
    if (samples.length && process.env.YAW) {
      url.searchParams.set('yaw', process.env.YAW)
      url.searchParams.set('pitch', process.env.PITCH || '0')
    }
    await page.goto(url.href)
    await page.waitForSelector('body[data-ready]', { timeout: 60000 })
    console.log(
      await page.evaluate(() => {
        const gl = document.querySelector('canvas').getContext('webgl2')
        const info = gl.getExtension('WEBGL_debug_renderer_info')
        return gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
      }),
    )
    const start = Number(process.env.FRAME_START || 0),
      end = Number(process.env.FRAME_END || frames)
    for (let i = start; i < (samples.length || end); i++) {
      const seconds = samples.length ? samples[i] : i / fps
      const file =
        temp +
        (samples.length ? (process.env.YAW ? '/look-' : '/shot-') + seconds : '/f' + i) +
        '.jpg'
      if (process.env.RESUME && existsSync(file)) continue
      const jpeg = await page.evaluate((t) => {
        window.dispatchEvent(new CustomEvent('kodama-shot', { detail: t }))
        return document.getElementById('world').toDataURL('image/jpeg', 0.967).split(',')[1]
      }, seconds)
      if (failed) throw Error('Scene error')
      writeFileSync(file, Buffer.from(jpeg, 'base64'))
      if (samples.length || i % fps === 0) console.log(seconds, 'seconds')
    }
  } finally {
    await browser.close()
  }
  if (samples.length || process.env.CAPTURE_ONLY) process.exit(0)
}
for (let i = 0; i < frames; i++)
  if (!existsSync(temp + '/f' + i + '.jpg')) throw Error('Missing frame ' + i)
function run(bin, args) {
  const result = spawnSync(bin, args, { stdio: 'inherit' })
  if (result.status !== 0) throw result.error ?? new Error(bin + ' failed')
}
run(process.env.PYTHON || 'python3', ['tools/soundtrack.py', temp + '/mix.wav'])
const credits = readFileSync('public/CREDITS.txt', 'utf8').trim()
for (const preview of night ? [false] : [false, true]) {
  run('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-framerate',
    String(fps),
    '-i',
    temp + '/f%d.jpg',
    '-i',
    temp + '/mix.wav',
    '-t',
    String(frames / fps),
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    preview ? '21' : night ? '19' : '18',
    ...(preview ? ['-maxrate', '14M', '-bufsize', '20M'] : []),
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    preview ? '192k' : '224k',
    '-metadata',
    night ? 'title=Kodama · Moonlight' : 'title=Kodama · The bell trail',
    '-metadata',
    'comment=' + credits,
    '-movflags',
    '+faststart',
    night ? 'Kodama-Night.mp4' : preview ? 'Ancient-Forest-preview.mp4' : 'Ancient-Forest.mp4',
  ])
}
