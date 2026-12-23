import { icon } from './media.js'
import './zoom.css'

const clamp = (x,min,max) => Math.min(max,Math.max(min,x))
const separation = (a,b) => Math.hypot(b.x-a.x,b.y-a.y)
const midpoint = (a,b) => ({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5})

// Reuse the live media element. Zooming doesn't download another image,
// change image quality, restart the video or reset the chapter position.
export class MediaZoom {
  constructor(dialog) {
    this.dialog = dialog
    this.overlay = document.createElement('div')
    const layer = this.overlay
    layer.hidden = true
    layer.className = 'media-zoom'
    layer.innerHTML = `<div class="zoom-viewport"></div>
      <button class="zoom-back" aria-label="返回相框">${icon('minimise')}</button>
      <div class="zoom-tools">
        <button aria-label="缩小">${icon('minus')}</button>
        <button aria-label="恢复原比例"></button>
        <button aria-label="放大">${icon('plus')}</button>
      </div>`
    dialog.append(layer)
    this.surface = layer.querySelector('.zoom-viewport')
    this.back = layer.querySelector('.zoom-back')
    const [less,reset,more] = layer.querySelectorAll('.zoom-tools button')
    this.less = less
    this.more = more
    this.reset = reset
    this.back.onclick = () => this.close()
    reset.onclick = () => this.zoom(1)
    less.onclick = () => this.zoom(this.scale/1.45)
    more.onclick = () => this.zoom(this.scale*1.45)
    this.pointers = new Map()
    this.bind()
  }

  open() {
    const frame = this.dialog.querySelector('.story-frame')
    if (!frame || this.media) return
    this.media = frame.querySelector('img,video')
    this.host = frame
    this.returnFocus = document.activeElement
    for (const child of this.dialog.children) if (child!==this.overlay) child.inert=true
    this.overlay.hidden = false
    this.scale = 1
    this.x = this.y = 0
    this.move(this.surface)
    this.media.addEventListener('load',this.fit)
    this.media.addEventListener('loadedmetadata',this.fit)
    window.addEventListener('resize',this.fit)
    this.fit()
    this.back.focus({preventScroll:true})
  }

  move(parent) {
    const media = this.media
    const playing = media instanceof HTMLVideoElement && !media.paused
    if (parent.moveBefore) parent.moveBefore(media,null)
    else parent.append(media)
    if (playing && media.paused) media.play().catch(()=>{})
  }

  fit = () => {
    const media = this.media
    const aspect = media.naturalWidth/media.naturalHeight || media.videoWidth/media.videoHeight ||
      Number(this.host.closest('figure').style.getPropertyValue('--ratio'))
    const oldWidth = this.width, oldHeight = this.height
    this.width = Math.min(this.surface.clientWidth,this.surface.clientHeight*aspect)
    this.height = this.width/aspect
    media.style.width = this.width+'px'
    media.style.height = this.height+'px'
    // A decoded full-resolution image may replace the thumbnail mid-zoom.
    // Preserve the same part of the photo, including through phone rotation.
    if (oldWidth && oldHeight) {
      this.x *= this.width/oldWidth
      this.y *= this.height/oldHeight
    }
    this.paint()
  }

  close() {
    if (!this.media) return
    window.removeEventListener('resize',this.fit)
    this.media.removeEventListener('load',this.fit)
    this.media.removeEventListener('loadedmetadata',this.fit)
    this.media.removeAttribute('style')
    this.move(this.host)
    this.media = this.host = null
    this.pointers.clear()
    this.tap = null
    this.overlay.hidden = true
    for (const child of this.dialog.children) child.inert = false
    if (this.dialog.open) this.returnFocus?.focus({preventScroll:true})
  }

  paint() {
    const boundX = Math.max(0,(this.width*this.scale-this.surface.clientWidth)/2)
    const boundY = Math.max(0,(this.height*this.scale-this.surface.clientHeight)/2)
    this.x = clamp(this.x,-boundX,boundX)
    this.y = clamp(this.y,-boundY,boundY)
    this.media.style.transform = `translate3d(${this.x}px,${this.y}px,0) scale(${this.scale})`
    this.reset.textContent = Math.round(this.scale*100)+'%'
    this.less.disabled = this.scale<=1
    this.more.disabled = this.scale>=5
    this.surface.style.cursor = this.scale>1 ? 'grab' : 'zoom-in'
  }

  zoom(value,center={x:0,y:0}) {
    const next = clamp(value,1,5)
    const ratio = next/this.scale
    this.x = center.x - (center.x-this.x)*ratio
    this.y = center.y - (center.y-this.y)*ratio
    this.scale = next
    this.paint()
  }

  bind() {
    const area = this.surface, points = this.pointers
    const local = e => {
      const box = area.getBoundingClientRect()
      return {x:e.clientX-box.left-box.width/2,y:e.clientY-box.top-box.height/2}
    }
    area.onwheel = e => {
      e.preventDefault()
      this.zoom(this.scale*Math.exp(-e.deltaY*.0018),local(e))
    }
    area.onpointerdown = e => {
      if (e.button!==0 || points.size>=2) return
      area.setPointerCapture(e.pointerId)
      const p = local(e)
      points.set(e.pointerId,p)
      this.initial = points.size===1 ? p : null
    }
    area.onpointermove = e => {
      const before=points.get(e.pointerId)
      if (!before) return
      const p=local(e)
      if (this.initial && separation(this.initial,p)>6) this.initial = null
      if (points.size===2) {
        const other = Array.from(points.values()).find(point=>point!==before)
        const ratio = separation(p,other)/Math.max(1,separation(before,other))
        this.zoom(this.scale*ratio,midpoint(before,other))
        this.x+=(p.x-before.x)/2
        this.y+=(p.y-before.y)/2
      } else {
        this.x+=p.x-before.x
        this.y+=p.y-before.y
      }
      points.set(e.pointerId,p)
      this.paint()
    }
    area.onpointerup = e => {
      if (!points.delete(e.pointerId) || !this.initial) return
      const p = local(e)
      const now = performance.now()
      const doubleTap = this.tap && now-this.tap.at<345 && separation(this.tap,p)<34
      if (doubleTap || e.pointerType==='mouse') {
        this.zoom(this.scale>1 ? 1 : 2.5,p)
        this.tap = null
      } else this.tap = {...p,at:now}
    }
    area.onpointercancel = area.onlostpointercapture = e => points.delete(e.pointerId)
    this.overlay.onkeydown = e => {
      const keys = {
        ArrowLeft:()=>this.x+=60, ArrowRight:()=>this.x-=60,
        ArrowUp:()=>this.y+=60, ArrowDown:()=>this.y-=60,
        '+':()=>this.more.click(), '=':()=>this.more.click(), '-':()=>this.less.click(), '0':()=>this.reset.click(),
      }
      if (keys[e.key] && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        keys[e.key]()
        this.paint()
      }
      e.stopPropagation()
    }
  }
}
