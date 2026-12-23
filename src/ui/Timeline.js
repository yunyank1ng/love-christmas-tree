import { thumbnail } from './media.js'
import { icon } from './ornaments.js'

// The thirty stations are the original chapters, including grouped moments.
// Only load their tiny previews once the visitor actually opens this sheet.
export function buildTimeline(panel, chapters, onSelect) {
  const grid = panel.querySelector('.moments')
  const detail = panel.querySelector('.moment-detail')
  const hint = '轻点照片，回到那一刻'
  const fragment = document.createDocumentFragment()
  for (const chapter of chapters) {
    const item = chapter.items[0]
    const button = document.createElement('button')
    const image = new Image()
    image.alt = ''
    image.decoding = 'async'
    image.src = thumbnail(item)
    button.dataset.order = chapter.order
    button.setAttribute('aria-label',chapter.label+' '+item.caption)
    const label = document.createElement('span')
    label.textContent = chapter.label.slice(1)
    button.append(image,label)
    if (chapter.hasVideo || chapter.count>1) {
      button.insertAdjacentHTML('beforeend',icon(chapter.hasVideo ? 'film' : 'stack'))
    }
    const describe = () => { detail.textContent = item.caption }
    const reset = () => { detail.textContent = hint }
    button.onpointerenter = button.onfocus = describe
    button.onpointerleave = button.onblur = reset
    button.onclick = () => onSelect(chapter)
    fragment.append(button)
  }
  grid.replaceChildren(fragment)
  detail.textContent = hint
  grid.onkeydown = event => {
    const i = Number(event.target.dataset.order) - 1
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const steps = {ArrowUp:-cols,ArrowDown:cols,ArrowRight:1,ArrowLeft:-1,Home:-i,End:chapters.length-i-1}
    const step = steps[event.key]
    if (step == null) return
    event.preventDefault()
    grid.children[i+step]?.focus()
  }
}
