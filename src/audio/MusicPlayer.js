const sound = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" aria-hidden="true">
  <path d="M3 9h4l5-4v14l-5-4H3z"/>
  <path class="silent" d="m16 10 5 5m-5 0 5-5"/>
  <path class="loud" d="M15.7 9a4.5 4.5 0 0 1 0 6m2.9-9a8.2 8.2 0 0 1 0 12"/>
</svg>`

const notes = {
  ripple: [1046.5],
  photo: [783.99, 1046.5],
  gift: [659.25, 987.77],
  snow: [783.99, 987.77, 1174.66],
  fireworks: [1046.5, 1567.98],
}

export class MusicPlayer {
  constructor(button, music) {
    if (!music?.src) return
    this.button = button
    this.audio = new Audio()
    this.audio.preload = 'none'
    this.audio.loop = music.loop ?? true
    this.audio.src = music.src
    this.volume = Math.min(1,Math.max(0,music.volume ?? .7))
    this.button.innerHTML = `<span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
      <span class="song"></span>${sound}`
    button.querySelector('.song').textContent = music.title
    button.title = [music.title,music.artist].filter(Boolean).join(' · ')
    this.sync()
    button.onclick = () => {
      if (this.audio.paused || this.audio.muted) this.start()
      else {
        this.audio.muted = true
        cancelAnimationFrame(this.fade)
        this.sync()
      }
    }
    this.audio.addEventListener('playing', () => this.sync())
    this.audio.addEventListener('pause', () => this.sync())
    document.body.append(this.audio)
  }

  sync() {
    const on = !this.audio.paused && !this.audio.muted
    this.button.setAttribute('aria-pressed',String(on))
    this.button.setAttribute('aria-label',on ? '音乐静音' : '播放音乐')
    // Silence the decaying notes too, not just subsequent taps.
    if (this.chimeGain) this.chimeGain.gain.setTargetAtTime(on ? this.volume : 0, this.context.currentTime, .005)
  }

  chime(event) {
    if (!this.audio || this.audio.paused || this.audio.muted) return
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    if (!this.context) {
      // Create the graph on the first interaction, inside the user gesture.
      try {
        this.context = new Context()
      } catch {
        return
      }
      this.chimeGain = this.context.createGain()
      this.chimeGain.gain.value = this.volume
      this.chimeGain.connect(this.context.destination)
      this.nextRipple = 0
    }
    const ctx = this.context
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    const now = ctx.currentTime
    // Limit repeated splashes only. A quick tap on a different object
    // should still sound its own notes.
    if (event === 'ripple') {
      if (now < this.nextRipple) return
      this.nextRipple = now + .09
    }
    // The faint, slightly sharp overtone dies away before the fundamental.
    notes[event].forEach((frequency,i) => {
      const start = now + .14*i
      for (const [ratio, level, decay] of [[1,.022,.88],[2.013,.004,.35]]) {
        const oscillator = ctx.createOscillator()
        const envelope = ctx.createGain()
        oscillator.frequency.value = frequency*ratio
        envelope.gain.setValueAtTime(0,start)
        envelope.gain.linearRampToValueAtTime(level*(1-.27*i),start+.014)
        envelope.gain.exponentialRampToValueAtTime(.00001,start+decay)
        oscillator.connect(envelope).connect(this.chimeGain)
        oscillator.start(start)
        oscillator.stop(start+decay)
      }
    })
  }

  enter() {
    if (!this.audio) return
    this.start()
    this.button.hidden = false
  }

  start() {
    cancelAnimationFrame(this.fade)
    const audio = this.audio
    audio.volume = 0
    audio.muted = false
    // Begin playback in the click handler while the browser gesture is active.
    audio.play().then(() => {
      if (audio.muted) return
      this.sync()
      const started = performance.now()
      const ramp = now => {
        const t = Math.min(1, Math.max(0,(now-started)/2400))
        audio.volume = this.volume * (.5 - Math.cos(Math.PI*t)*.5)
        if (t<1) this.fade = requestAnimationFrame(ramp)
      }
      this.fade = requestAnimationFrame(ramp)
    }).catch(() => this.sync())
  }
}
