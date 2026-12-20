// Soft canopy wind, distant calls and a struck bronze bell.
// All synthesis starts on a user gesture.
export class Sound {
  ctx?: AudioContext
  master?: GainNode
  enabled = false
  private nextBird = 0
  private voices = new Set<OscillatorNode>()
  reset() {
    this.nextBird = 0
    for (const voice of this.voices) voice.stop()
    this.voices.clear()
  }
  playing = false
  play() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      const out = (this.master = ctx.createGain())
      out.gain.value = 0
      out.connect(ctx.destination)
      const buf = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate)
      for (let k = 0; k < 2; k++) {
        const channel = buf.getChannelData(k)
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
      }
      const stream = ctx.createBufferSource()
      stream.buffer = buf
      stream.loop = true
      // Filter only the wind, keeping the bronze bell harmonics intact.
      const wind = ctx.createBiquadFilter()
      wind.type = 'lowpass'
      wind.frequency.value = 1050
      wind.Q.value = -3
      wind.connect(out)
      for (const [freq, q, gain] of [
        [438, 0.65, 0.027],
        [152, 0.8, 0.067],
      ]) {
        const filter = ctx.createBiquadFilter(),
          level = ctx.createGain()
        filter.type = 'bandpass'
        filter.frequency.value = freq
        filter.Q.value = q
        level.gain.value = gain
        stream.connect(filter).connect(level).connect(wind)
      }
      stream.start()
    }
    this.playing = true
    this.visibility()
    this.enabled = true
    this.master!.gain.setTargetAtTime(0.71, this.ctx.currentTime, 0.34)
  }
  visibility() {
    if (!this.ctx) return
    if (this.playing && !document.hidden) void this.ctx.resume()
    else void this.ctx.suspend()
  }
  pause() {
    this.playing = false
    this.visibility()
  }
  mute() {
    this.reset()
    this.enabled = false
    this.pause()
  }
  note(
    f: number,
    end: number,
    delay: number,
    duration: number,
    gain: number,
    pan: number,
    attack = 0.035,
  ) {
    if (!this.ctx || !this.enabled) return
    const c = this.ctx,
      t = c.currentTime + delay
    const source = c.createOscillator(),
      env = c.createGain(),
      stereo = c.createStereoPanner()
    source.frequency.setValueAtTime(f, t)
    source.frequency.exponentialRampToValueAtTime(end, t + duration * 0.68)
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(gain, t + attack)
    env.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    stereo.pan.value = pan
    source.connect(env).connect(stereo).connect(this.master!)
    this.voices.add(source)
    source.onended = () => this.voices.delete(source)
    source.start(t)
    source.stop(t + duration)
  }
  bell() {
    for (const [pitch, volume, tail] of [
      [196, 0.115, 13],
      [197.1, 0.052, 11],
      [397, 0.063, 9],
      [564, 0.038, 7],
      [832, 0.018, 5],
      [1247, 0.012, 3],
    ]) {
      this.note(pitch, pitch * 0.999, 0, tail, volume, -0.31, 0.047)
      this.note(pitch, pitch, 0.32, tail, 0.22 * volume, 0.56, 0.22)
    }
  }
  ambience(t: number, moon: number) {
    if (!this.playing || t < this.nextBird) return
    const pan = Math.random() * 1.6 - 0.8
    if (moon < 0.6) {
      this.note(1870, 2950, 0, 0.34, 0.009, pan)
      this.note(2410, 1890, 0.21, 0.52, 0.007, pan)
      this.note(2350, 1930, 0.47, 0.38, 0.005, pan)
    } else {
      this.note(630, 516, 0, 0.65, 0.023, pan, 0.127)
      this.note(574, 465, 0.62, 1.34, 0.021, pan, 0.18)
    }
    this.nextBird = t + 6 + Math.random() * 7
  }
}
