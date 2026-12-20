// Use the same original performance in the browser and the film exports.
export class Sound {
  private track: HTMLAudioElement
  private active = false
  enabled = false
  constructor(assets?: Record<string, string>) {
    const path = './assets/bell-trail.mp3'
    this.track = new Audio(assets?.[path] ?? path)
  }
  play(seconds: number, loop = false) {
    this.enabled = true
    this.active = true
    this.track.loop = loop
    this.track.currentTime = seconds
    this.resume()
  }
  private resume() {
    if (this.active && this.enabled && !document.hidden) {
      this.track.play().catch((error) => {
        if (error.name !== 'AbortError') console.warn('Score unavailable', error)
      })
    }
  }
  pause() {
    this.active = false
    this.track.pause()
  }
  visibility() {
    if (document.hidden) this.track.pause()
    else this.resume()
  }
  mute() {
    this.enabled = false
    this.pause()
  }
  sync(seconds: number) {
    if (this.active && !this.track.paused && Math.abs(this.track.currentTime - seconds) > 0.28)
      this.track.currentTime = seconds
  }
}
