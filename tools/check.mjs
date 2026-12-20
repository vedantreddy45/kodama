import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--use-angle=gl'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  mkdirSync('renders', { recursive: true })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.route('http://**', (r) => r.abort())
  await page.route('https://**', (r) => r.abort())
  // The music element is offscreen. Observe actual playback as well as the HUD.
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      if (this instanceof HTMLAudioElement) window.testTrack = this
      return play.call(this)
    }
  })
  await page.goto(pathToFileURL('Kodama.html').href)
  await page.waitForSelector('body[data-ready]', { timeout: 60000 })
  const press = (key) => page.keyboard.press(key)
  const mode = () => page.getAttribute('#play', 'aria-label')
  const capture = async (name) => page.screenshot({ path: 'renders/' + name + '.jpg', quality: 94 })
  const fps = async () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          let frames = 0,
            start = performance.now()
          function tick(now) {
            if (++frames > 60)
              resolve([Math.round(60000 / (now - start)), document.querySelector('canvas').width])
            else requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        }),
    )
  if (!process.env.PLAYBACK_ONLY) {
    assert.equal(await mode(), 'Play film')
    await page.waitForFunction(
      () => document.querySelector('h1').textContent === 'The Ancient Forest',
    )
    await capture('forest')
    console.log('Forest FPS and render width', await fps())
    await page.click('#chapter')
    await page.waitForFunction(
      () => document.querySelector('h1').textContent === 'The Fallen Fortress',
    )
    assert.equal(await mode(), 'Replay')
    console.log('Fort FPS and render width', await fps())
    await capture('fort')
    await page.click('#chapter')
    await page.waitForFunction(
      () => document.querySelector('h1').textContent === 'The Upper Courtyard',
    )
    await capture('courtyard')
    // Walking and film playback should cross the same threshold at the top.
    await press('2')
    await page.waitForFunction(
      () => document.querySelector('h1').textContent === 'The Fallen Fortress',
    )
    await page.keyboard.down('w')
    await page.waitForFunction(
      () => document.querySelector('h1').textContent === 'The Upper Courtyard',
      null,
      { timeout: 12000 },
    )
    await page.keyboard.up('w')
    await capture('walk-up')
    // The controls fade while walking. Moving the pointer reveals them.
    await page.mouse.move(560, 350)
    await page.click('#chapter')
    await page.waitForFunction(
      () => document.querySelector('h1').textContent === 'The Ancient Forest',
    )
    await press('n')
    await page.waitForTimeout(2700)
    await press('2')
    await page.waitForFunction(
      () => document.querySelector('h1').textContent === 'The Fallen Fortress',
    )
    await page.waitForTimeout(350)
    await capture('night-fort')
    await press('1')
    await page.waitForFunction(
      () => document.querySelector('h1').textContent === 'The Ancient Forest',
    )
    await press('h')
    await page.waitForTimeout(780)
    await capture('night-forest')
    await press('h')
    await press('n')
    await page.click('#play')
    assert.equal(await mode(), 'Pause')
    await page.waitForFunction(() => window.testTrack?.currentTime > 0.25)
    assert.ok(await page.evaluate(() => Math.abs(window.testTrack.duration - 30) < 0.1))
    await press('Space')
    assert.equal(await mode(), 'Resume')
    assert.ok(await page.evaluate(() => window.testTrack.paused))
    await press('Space')
    await page.waitForFunction(() => !window.testTrack.paused)
    await press('Space')
    await page.keyboard.down('w')
    await page.waitForTimeout(760)
    await page.keyboard.up('w')
    assert.equal(await mode(), 'Replay')
    assert.ok(await page.evaluate(() => window.testTrack.loop && !window.testTrack.paused))
    await press('m')
    assert.ok(await page.evaluate(() => window.testTrack.paused))
    assert.equal(await page.getAttribute('#audio', 'aria-pressed'), 'false')
    await press('r')
    assert.equal(await mode(), 'Pause')
    await press('Slash')
    await page.waitForSelector('dialog[open]')
    await press('Escape')
    await page.setViewportSize({ width: 390, height: 844 })
    await press('2')
    await page.waitForTimeout(800)
    await capture('mobile-fort')
    await press('1')
    await page.waitForTimeout(800)
    await capture('mobile-forest')
    await press('3')
    await page.waitForTimeout(800)
    await capture('mobile-courtyard')
  }
  if (!process.env.CONTROLS_ONLY) {
    if (
      (await page.getAttribute('#audio', 'aria-pressed')) === 'false' &&
      !process.env.PLAYBACK_ONLY
    )
      await press('m')
    // Follow the same camera from the clearing through the gate.
    await page.setViewportSize({ width: 960, height: 540 })
    await press('r')
    await page.waitForFunction(() => window.testTrack?.currentTime > 0.15 && !window.testTrack.loop)
    for (const title of ['The Ancient Forest', 'The Fallen Fortress', 'The Upper Courtyard']) {
      await page.waitForFunction(
        (title) => document.querySelector('h1').textContent === title,
        title,
        { timeout: 24000 },
      )
      console.log('Entered', title)
    }
    await page.waitForFunction(
      () => document.querySelector('#play').getAttribute('aria-label') === 'Replay',
      null,
      { timeout: 20000 },
    )
    assert.ok(
      await page.evaluate(() => window.testTrack.paused && window.testTrack.currentTime > 29),
    )
  }
  await page.goto(pathToFileURL('review/index.html').href)
  const labels = ['Forest', 'First pass', 'Fortress', 'Waterfall', 'Koi']
  if (await page.getByRole('button', { name: 'Courtyard' }).count()) labels.push('Courtyard')
  for (const label of labels) {
    await page.getByRole('button', { name: label, exact: true }).click()
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
    if (label === 'Fortress' || label === 'Waterfall' || label === 'Courtyard') {
      await page.locator('#reference').selectOption('before')
      await page.evaluate(() => document.querySelector('#left').decode())
      assert.match(await page.locator('#left').getAttribute('src'), /-before.jpg$/)
      await page.locator('#reference').selectOption('concept')
    }
    await page.locator('input').focus()
    await press('ArrowLeft')
  }
  assert.equal(await page.locator('input').inputValue(), String(50 - labels.length))
  assert.deepEqual(errors, [])
  console.log('Offline checks passed')
} finally {
  await browser.close()
}
