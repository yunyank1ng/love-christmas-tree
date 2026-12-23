import { swipe } from './gestures.js'
import { MediaZoom } from './MediaZoom.js'
import { buildPage, clearPage, icon, turnPage } from './media.js'

export class ChapterModal {
  constructor(data, onClose) {
    this.chapters = data.chapters
    const dialog = document.createElement('dialog')
    this.dialog = dialog
    dialog.id = 'chapter-modal'
    dialog.setAttribute('aria-label', '回看回忆')
    dialog.innerHTML = `
      <div class="viewer-head">
        <button data-action="zoom" aria-label="全屏查看" title="全屏查看">${icon('maximise')}</button>
        <button data-action="close" aria-label="关闭" autofocus>${icon('close')}</button>
      </div>
      <div class="story-stage" aria-live="polite"></div>
      <div class="story-transport">
        <button data-action="prev">${icon('prev')}</button>
        <span class="story-count"></span>
        <button data-action="next">${icon('next')}</button>
        <button data-action="grid">${icon('grid')}一起看</button>
      </div>`
    document.body.append(dialog)
    this.stage = dialog.querySelector('.story-stage')
    this.count = dialog.querySelector('.story-count')
    this.controls = Object.fromEntries(Array.from(dialog.querySelectorAll('button'),
      button => [button.dataset.action, button]))
    this.zoom = new MediaZoom(dialog)
    this.controls.zoom.onclick = () => this.zoom.open()
    dialog.oncancel = event => {
      if (this.zoom.media) {
        event.preventDefault()
        this.zoom.close()
      }
    }
    swipe(this.stage,step => this.navigate(step))
    this.controls.close.onclick = () => this.close()
    this.controls.grid.onclick = () => this.open(this.chapter)
    this.controls.prev.onclick = () => this.navigate(-1)
    this.controls.next.onclick = () => this.navigate(1)
    dialog.onkeydown = event => {
      if (event.key === 'ArrowLeft') this.controls.prev.click()
      if (event.key === 'ArrowRight') this.controls.next.click()
    }
    dialog.onclick = event => {
      if (!event.target.closest('figure, button, .story-badge, .story-transport, .media-zoom, .viewer-head')) this.close()
    }
    dialog.onclose = () => {
      if (dialog.open) return
      this.zoom.close()
      clearPage(this.stage)
      this.chapter = this.entries = null
      onClose?.()
    }
  }

  open(chapter, item, direction=1) {
    this.zoom.close()
    const focused = item && chapter.items.length > 1
    this.chapter = chapter
    this.entries = focused ? chapter.items : this.chapters
    this.index = focused
      ? chapter.items.findIndex(entry => entry.id === item.id)
      : this.chapters.findIndex(entry => entry.order === chapter.order)
    const multiple = !focused && chapter.items.length > 1
    this.controls.zoom.hidden = multiple
    this.controls.grid.hidden = !focused || chapter.gallery === true
    this.controls.prev.disabled = this.index === 0
    this.controls.next.disabled = this.index === this.entries.length - 1
    const unit = chapter.gallery ? '张' : focused ? '条' : '站'
    this.controls.prev.setAttribute('aria-label', '上一'+unit)
    this.controls.next.setAttribute('aria-label', '下一'+unit)
    this.count.textContent = `${String(this.index + 1).padStart(2, '0')} / ${String(this.entries.length).padStart(2, '0')}`
    turnPage(this.stage,buildPage(chapter, {
      item,
      fullSize: true,
      onExpand: multiple ? entry => this.open(chapter, entry) : () => this.zoom.open(),
    }),direction)
    if (!this.dialog.open) this.dialog.showModal()
    this.stage.querySelector('video')?.play().catch(() => {})
  }

  navigate(step) {
    const entry = this.entries[this.index + step]
    if (!entry || this.zoom.media) return
    if (this.entries === this.chapters) this.open(entry,undefined,step)
    else this.open(this.chapter,entry,step)
  }

  close() {
    this.dialog.close()
  }
}
