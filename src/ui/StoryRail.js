import { thumbnail } from './media.js'
import { icon } from './ornaments.js'

// Keep the current page and playback time intact while scrubbing. Only the
// final destination creates a new image group or video decoder.
export class StoryRail {
  constructor(element, chapters, { pause, resume, go }) {
    const input = element.querySelector('input')
    const bubble = element.querySelector('output')
    this.element = element
    this.input = input
    this.chapters = chapters
    let previewIndex
    const hide = () => {
      delete element.dataset.preview
      previewIndex = undefined
    }
    const preview = index => {
      if (previewIndex===index && element.hasAttribute('data-preview')) return
      previewIndex = index
      const chapter = chapters[index]
      const mark = chapter.hasVideo ? 'film' : chapter.count>1 ? 'stack' : ''
      bubble.innerHTML = '<b></b><span></span>'+(mark ? icon(mark) : '')
      bubble.querySelector('b').style.backgroundImage = 'url("'+thumbnail(chapter.items[0])+'")'
      bubble.querySelector('span').textContent = chapter.label
      bubble.style.setProperty('--position',100*index/(chapters.length-1)+'%')
      element.dataset.preview = ''
    }
    input.onpointerdown = event => {
      if (this.active || !event.isPrimary || event.button!==0) return
      this.pointer = event.pointerId
      pause()
      preview(input.valueAsNumber-1)
    }
    input.onpointermove = event => {
      if (this.active || event.pointerType!=='mouse' || event.buttons) return
      const box = element.getBoundingClientRect()
      const t = Math.min(1, Math.max(0,(event.clientX-box.left)/box.width))
      preview(Math.round(t*(chapters.length-1)))
    }
    input.onpointerleave = () => { if (!this.active) hide() }
    input.oninput = () => {
      const next = input.valueAsNumber-1
      if (this.active) {
        preview(next)
        this.describe(next)
      } else if (next!==this.index) go(next)
    }
    const release = (event,commit) => {
      if (!this.active || event.pointerId!=null && event.pointerId!==this.pointer) return
      const next = input.valueAsNumber-1
      this.pointer = undefined
      hide()
      if (commit && next!==this.index) go(next)
      else {
        this.select(this.index)
        resume()
      }
    }
    window.addEventListener('pointerup',event=>release(event,true))
    window.addEventListener('pointercancel',event=>release(event,false))
    window.addEventListener('blur',event=>release(event,false))
  }

  get active() { return this.pointer!=null }

  describe(index) {
    const chapter = this.chapters[index]
    this.input.setAttribute('aria-valuetext', chapter.label+' '+chapter.items[0].caption)
  }

  select(index) {
    this.pointer = undefined
    this.index = index
    this.input.value = index+1
    this.describe(index)
    delete this.element.dataset.preview
  }
}
