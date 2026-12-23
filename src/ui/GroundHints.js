// Two brief labels introduce the otherwise unmarked 3D interactions.
// Their anchors follow the actual rotating objects until the first gesture.
export class GroundHints {
  constructor(root, scene) {
    this.scene = scene
    this.root = root
    this.snow = root.querySelector('[data-cuddle]')
    this.gift = root.querySelector('[data-unwrap]')
    this.snow.onclick = () => { this.hide(); scene.cuddle() }
    this.gift.onclick = () => { this.hide(); scene.openGift() }
    const dismiss = event => {
      if (this.root.hidden || this.root.contains(event.target)) return
      this.hide()
    }
    document.addEventListener('pointerdown',dismiss,true)
    document.addEventListener('keydown',dismiss,true)
    document.addEventListener('wheel',dismiss,{passive:true})
  }

  show() {
    if (this.seen || innerHeight<610) return
    this.seen = true
    this.root.hidden = false
    this.start = performance.now()
    const follow = now => {
      const scene = this.scene
      if (this.root.hidden || !scene.ready || now-this.start>9500 || innerHeight<610)
        return this.hide()
      const left = scene.project(scene.snow.pair)
      const right = scene.project(scene.gift.group)
      const y = Math.max(left.y,right.y)+innerHeight*.051+11
      this.snow.style.transform = 'translate3d('+Math.round(left.x-13)+'px,'+Math.round(y)+'px,0)'
      this.gift.style.transform = 'translate3d('+Math.round(right.x+13)+'px,'+Math.round(y)+'px,0)'
      this.frame = requestAnimationFrame(follow)
    }
    this.frame = requestAnimationFrame(follow)
  }

  hide() {
    cancelAnimationFrame(this.frame)
    this.root.hidden = true
  }
}
