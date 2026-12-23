import { StoryRail } from './StoryRail.js'
import { swipe } from './gestures.js'
import { buildPage, clearPage, icon, preload, releasePreload, turnPage } from './media.js'

const padded = number => String(number).padStart(2, '0')

export class StoryShowcase {
  constructor(root, data, album, onEnd) {
    this.root = root
    this.album = album
    this.chapters = data.chapters
    this.onEnd = onEnd
    this.upcoming = preload(this.chapters[0])
    const startDate = data.anniversaryStart.replaceAll('-', '.')
    root.setAttribute('aria-label', '星空回忆')
    root.innerHTML = `
      <div class="story-head">
        <div class="story-days">${icon('star')}${startDate} · 相爱第 ${data.days} 天</div>
        <div class="story-progress">
          <div class="story-rail">
            <input type="range" min="1" max="${this.chapters.length}" value="1" aria-label="跳到指定回忆">
            <output aria-hidden="true"></output>
            ${'<i></i>'.repeat(this.chapters.length + 1)}
            <div class="story-light"></div><div class="story-tip">${icon('star')}</div>
          </div>
          <span class="story-count"></span>
        </div>
      </div>
      <div class="story-stage" aria-live="polite"></div>
      <div class="story-foot">
        <div class="story-transport">
          <button data-action="prev" aria-label="上一站">${icon('prev')}<span>上一站</span></button>
          <button data-action="pause"></button>
          <button data-action="next" aria-label="下一站"><span>下一站</span>${icon('next')}</button>
        </div>
        <button data-action="skip">跳过直达圣诞树${icon('skip')}</button>
      </div>`
    this.stage = root.querySelector('.story-stage')
    this.count = root.querySelector('.story-count')
    this.light = root.querySelector('.story-light')
    this.tip = root.querySelector('.story-tip')
    this.controls = Object.fromEntries(Array.from(root.querySelectorAll('button'),
      button => [button.dataset.action, button]))
    this.rail = new StoryRail(root.querySelector('.story-rail'), this.chapters, {
      pause: () => this.stopClock(),
      resume: () => this.play(),
      go: index => this.show(index),
    })
    swipe(this.stage,step => {
      if (this.root.inert) return
      const next = this.index+step
      if (next>=0 && next<this.chapters.length) this.show(next)
    })
    this.controls.prev.onclick = () => this.show(this.index - 1)
    this.controls.next.onclick = () => this.show(this.index + 1)
    this.controls.skip.onclick = () => this.finish()
    this.controls.pause.onclick = () => this.setPaused(!this.paused)
    document.addEventListener('visibilitychange', () => {
      if (this.root.hidden || this.root.inert) return
      if (document.hidden) this.stopClock()
      else if (!this.paused) this.play()
    })
    document.addEventListener('keydown', event => {
      if (this.rail.active || event.target===this.rail.input && event.code!=='Space') return
      if (this.root.hidden || this.root.inert || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'ArrowLeft') this.controls.prev.click()
      else if (event.key === 'ArrowRight') this.controls.next.click()
      else if (event.code === 'Space' && !event.target.closest('button')) {
        event.preventDefault()
        this.controls.pause.click()
      }
    })
  }

  async start(reveal) {
    // Mount #01 for the stars to find its corners, then start its full dwell.
    this.previewing = false
    this.root.inert = Boolean(reveal)
    this.root.hidden = false
    this.paused = false
    this.show(0)
    if (reveal) {
      await reveal.play(this.root)
      this.root.inert = false
      if (!document.hidden && !this.paused) this.play()
    }
  }

  show(index) {
    if (index < 0) return
    if (index >= this.chapters.length) return this.finish()
    this.stopClock()
    const direction = index<this.index ? -1 : 1
    this.index = index
    this.elapsed = 0
    this.lastVideoTime = 0
    this.stalled = 0
    const chapter = this.chapters[index]
    this.root.dataset.order = chapter.order
    this.controls.prev.disabled = index === 0
    this.count.textContent = `${padded(chapter.order)} / ${padded(this.chapters.length)}`
    this.rail.select(index)
    turnPage(this.stage,buildPage(chapter, {
      prepared: this.upcoming,
      onExpand: item => this.expand(chapter,item),
    }),direction)
    releasePreload(this.upcoming)
    this.upcoming = preload(this.chapters[index + 1])
    this.video = this.stage.querySelector('video')
    this.duration = this.video ? 12 : chapter.count > 1 ? 5 : 3.5
    this.progress(0)
    this.setPaused(this.paused)
  }

  expand(chapter,item) {
    if (this.root.inert || this.rail.active) return
    this.stopClock()
    this.previewing = true
    this.root.inert = true
    this.album.open(chapter,item)
    // For a video, continue at the frame where the visitor tapped.
    if (item.type==='video' && this.video?.currentTime) {
      const clip = this.album.stage.querySelector('video')
      clip.currentTime = this.video.currentTime
    }
  }

  returnFromAlbum() {
    this.previewing = false
    this.root.inert = false
    if (!this.paused && !document.hidden) this.play()
  }

  setPaused(paused) {
    this.paused = paused
    const button = this.controls.pause
    button.innerHTML = icon(paused ? 'play' : 'pause')
    button.title = paused ? '继续' : '暂停'
    button.setAttribute('aria-label', button.title)
    if (paused) this.stopClock()
    else if (!document.hidden && !this.root.inert) this.play()
  }

  play() {
    if (this.rail.active || this.root.inert || document.hidden || this.paused) return
    cancelAnimationFrame(this.frame)
    this.video?.play().catch(() => {}) // Rapid navigation can abort a pending play.
    let last = performance.now()
    const tick = now => {
      const dt = Math.max(0, now - last) / 1000
      last = now
      this.elapsed += dt
      let progress = this.elapsed / this.duration
      // Buffering shouldn't shorten the video. Only the media clock counts
      // towards the 12s excerpt. Keep autoplay moving if playback fails.
      if (this.video) {
        const time = this.video.currentTime
        if (time + .1 < this.lastVideoTime) return this.show(this.index + 1)
        this.stalled = time > this.lastVideoTime ? 0 : this.stalled + dt
        this.lastVideoTime = time
        if (this.stalled >= this.duration) return this.show(this.index + 1)
        progress = time / Math.min(this.duration, this.video.duration || this.duration)
      }
      if (progress >= 1) return this.show(this.index + 1)
      this.progress(progress)
      this.frame = requestAnimationFrame(tick)
    }
    this.frame = requestAnimationFrame(tick)
  }

  progress(fraction) {
    const progress = (this.index + fraction) / this.chapters.length
    this.light.style.transform = `scaleX(${progress})`
    this.tip.style.transform = `translateX(${100*progress}%)`
  }

  stopClock() {
    cancelAnimationFrame(this.frame)
    this.video?.pause()
  }

  async finish() {
    this.stopClock()
    this.root.inert = true
    this.rail.select(this.index)
    const exit = this.root.animate([{opacity:1},{opacity:0}],{duration:460,easing:'ease-in',fill:'forwards'})
    await exit.finished
    clearPage(this.stage)
    this.video = null
    releasePreload(this.upcoming)
    this.upcoming = null
    this.root.hidden = true
    exit.cancel()
    this.onEnd()
  }
}
