import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TreeParticles } from './TreeParticles.js'
import { DRAW_SECONDS } from './TreeDraw.js'
import { PhotoOrnaments } from './PhotoOrnaments.js'
import { Fireworks } from './Fireworks.js'
import { WishFlight } from './WishFlight.js'
import { Starlight } from './Starlight.js'
import { GiftBox } from './GiftBox.js'
import { SnowPair } from './SnowPair.js'

const FOV_REFERENCE = 14.6
const DEFAULT_DISTANCE = 16.8
const COVER_Y = .68
const STORY_OPACITY = .49
const TREE_START_ANGLE = .5
const { smoothstep, lerp, clamp } = THREE.MathUtils

// Center crop the single sRGB texture, using the same UV scale in both
// dimensions per screen pixel. The orbit only changes the horizontal origin.
function cover(texture, aspect) {
  if (!texture.image || !aspect) return
  const ratio = texture.image.width / texture.image.height
  const x = Math.min(1, aspect / ratio)
  const y = Math.min(1, ratio / aspect)
  texture.repeat.set(x, y)
  texture.offset.set((1 - x) / 2, (1 - y) / 2)
}

export class GalaxyTreeScene {
  constructor(canvas, data, { onPhoto, onWish, onGift, onChime, onLit }) {
    this.canvas = canvas
    this.onPhoto = onPhoto
    this.onWish = onWish
    this.onGift = onGift
    this.onChime = onChime
    this.onLit = onLit
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(36,1,.05,150)
    // Sprites and frames already smooth their edges in the shaders.
    this.renderer = new THREE.WebGLRenderer({
      canvas, alpha:false, antialias:false, powerPreference:'high-performance',
    })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.setClearColor(0x020510)
    this.background = new THREE.TextureLoader().load('./backgrounds/bg-4.png', texture => {
      cover(texture, this.camera.aspect)
      this.scene.background = texture
    })
    this.background.colorSpace = THREE.SRGBColorSpace
    this.background.wrapS = THREE.MirroredRepeatWrapping
    this.background.generateMipmaps = false
    this.background.minFilter = THREE.LinearFilter
    this.controls = new OrbitControls(this.camera,canvas)
    this.controls.enablePan = false
    this.controls.enableDamping = true
    this.controls.dampingFactor = .10
    this.controls.rotateSpeed = .57
    this.controls.minDistance = 10
    this.controls.maxDistance = 18
    this.controls.minPolarAngle = Math.PI/2 - .12
    this.controls.maxPolarAngle = Math.PI/2 + .028
    this.controls.addEventListener('start', () => {
      this.dragging = true
      this.orbitReset = null
    })
    this.controls.addEventListener('end', () => { this.dragging = false; this.resumeSpin = this.time + 3 })
    const mobile = innerWidth < 760 || innerHeight < 520
    this.tree = new TreeParticles(mobile)
    this.photos = new PhotoOrnaments(data)
    this.fireworks = new Fireworks()
    this.lights = new Starlight(mobile)
    this.gift = new GiftBox()
    this.snow = new SnowPair()
    // Align the opening tableau with the camera once. After that the trunk,
    // snowmen, four lamps and present all share the same world rotation.
    this.giftOrbit = new THREE.Group()
    this.giftOrbit.rotation.y = -TREE_START_ANGLE
    this.gift.group.position.set(.78,-2.92,1.66)
    this.giftOrbit.add(this.gift.group,this.snow.group)
    this.tree.group.add(this.giftOrbit)
    this.scene.add(this.lights.group, this.tree.group, this.photos.group, this.fireworks.group)
    this.ray = new THREE.Raycaster()
    this.theme = 0
    this.time = performance.now()*.001
    this.ripples = this.bursts = 0
    this.resize()
    this.setMode('cover')
    this.bindPointers()
    window.addEventListener('resize', () => this.resize())
    this.renderer.setAnimationLoop(ms => this.draw(ms*.001))
  }

  resize() {
    this.width = innerWidth
    this.height = innerHeight
    this.maxDpr = Math.min(devicePixelRatio, 2, Math.sqrt(3600000/(this.width*this.height)))
    this.minDpr = Math.min(this.maxDpr, Math.max(.76, this.maxDpr*.6))
    this.renderer.setDrawingBufferSize(this.width,this.height,this.maxDpr)
    this.sampleSeconds = this.sampleFrames = this.spareWindows = 0
    this.refreshHz = 60
    this.tree.setMobile(this.width < 760 || this.height < 520)
    const aspect = this.width/this.height
    // Keep the original field of view, independent of the orbit distance.
    const compact = this.width <= 700 && aspect <= 1
    // The dock keeps a fixed touch target in landscape, even on a short phone.
    const short = aspect>1 ? Math.max(0,410-this.height)/100 : 0
    this.viewHeight = Math.max(compact ? 12.25 : 9.82+.62*short,5.75/aspect)
    this.aimY = compact ? -.15 : -.08-.14*short
    if (this.active) {
      this.controls.target.y = this.aimY
      // The visitor can rotate the phone while the enlarged viewer is open.
      if (this.focus) {
        const {from,aim} = this.focus
        from.y += this.aimY-aim.y
        aim.y = this.aimY
      }
    }
    this.viewWidth = this.viewHeight*aspect
    cover(this.background, aspect)
    this.camera.aspect = aspect
    this.camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(this.viewHeight/(2*FOV_REFERENCE)))
    this.camera.updateProjectionMatrix()
    this.layoutGallery()
  }

  // Measure actual foreground pacing, without scheduling or dropping frames.
  // Back off quickly under sustained load. Restore detail more slowly so a
  // single stalled decode cannot cause repeated canvas reallocations.
  adaptResolution(dt) {
    if (dt <= 0 || dt > .1) return
    this.sampleSeconds += dt
    this.sampleFrames++
    if (this.sampleSeconds < 1.25) return
    const hz = this.sampleFrames / this.sampleSeconds
    this.sampleSeconds = this.sampleFrames = 0
    this.refreshHz = Math.max(hz, this.refreshHz)
    const dpr = this.renderer.getPixelRatio()
    let next = dpr
    if (hz < this.refreshHz * .85) {
      this.spareWindows = 0
      next = Math.max(this.minDpr, dpr * Math.max(.76, Math.sqrt(hz/this.refreshHz)))
    } else if (hz >= this.refreshHz * .97) {
      if (++this.spareWindows >= 6) {
        this.spareWindows = 0
        next = Math.min(this.maxDpr, dpr * 1.09)
      }
    } else this.spareWindows = 0
    if (Math.abs(next-dpr) > .02) this.renderer.setDrawingBufferSize(this.width,this.height,next)
  }

  layoutGallery() {
    const scale = this.viewHeight * DEFAULT_DISTANCE / (FOV_REFERENCE * this.height)
    // Reserve the real bounds of the controls, including phone safe areas.
    const top = document.querySelector('#days')?.getBoundingClientRect().bottom || 70
    const bottom = document.querySelector('.tree-dock')?.getBoundingClientRect().top || this.height-85
    const margin = Math.min(26, this.height*.027)
    this.photos.layout(this.width*scale, (bottom-top-2*margin)*scale,
      (this.height-bottom-top)*scale/2, DEFAULT_DISTANCE)
  }

  setMode(mode, revealSeconds = 0) {
    const replay = mode === 'story' && this.active
    this.mode = mode
    this.active = mode === 'tree'
    this.canvas.tabIndex = -1
    this.controls.enabled = false
    // Keep the orbit, background UVs and particle clock across scene changes.
    // Only the caption needs to ease the view down to the tree's framing.
    if (mode === 'cover') {
      this.skyAngle = this.skyShift = this.lastAzimuth = 0
      this.galaxyOpacity = 1
      this.galaxyTime = 0
      this.frameSky(COVER_Y)
    }
    if (mode === 'story' || mode === 'gathering') {
      this.skyFadeSeconds = revealSeconds ? .92 * revealSeconds : 1.1
      this.skyFrom = {
        y: this.controls.target.y, distance: this.controls.getDistance(),
        polar: this.controls.getPolarAngle(), opacity: this.galaxyOpacity,
      }
      this.replay = replay
    }
    if (this.active) {
      this.galaxyOpacity = 0
      this.frameSky(this.aimY)
    }
    this.focus = null
    this.orbitReset = null
    this.canvas.classList.remove('focusing')
    this.growth = 0
    this.start = performance.now()*.001
    this.spread = this.destination = 0
    this.resumeSpin = this.start + DRAW_SECONDS
    this.spin = TREE_START_ANGLE + this.controls.getAzimuthalAngle()
    this.fireworks.group.visible = false
    this.photos.group.visible = this.giftOrbit.visible = false
    this.snow.start = this.gift.start = -Infinity
    this.photos.hovered = null
    this.photos.interactive = []
    this.photos.changing = false
    this.tree.star.visible = false
    this.canvas.style.cursor = 'default'
    if (this.active) this.tree.drawing.update(0)
    if (this.active) {
      this.photos.prepare()
      this.warmGallery = !navigator.connection?.saveData
    }
  }

  frameSky(y, blend=1) {
    const from = this.skyFrom
    const polar = Math.atan2(DEFAULT_DISTANCE, .67-y)
    this.controls.target.set(0, y, 0)
    this.camera.position.setFromSphericalCoords(
      blend === 1 ? DEFAULT_DISTANCE : lerp(from.distance,DEFAULT_DISTANCE,blend),
      blend === 1 ? polar : lerp(from.polar,polar,blend),
      this.controls.getAzimuthalAngle(),
    ).add(this.controls.target)
    this.controls.update()
  }

  drawSky(dt, dpr) {
    const elapsed = Math.max(0, this.time-this.start)
    const gathering = this.mode === 'gathering'
    const gather = gathering ? clamp((elapsed-.55)/4.45,0,1) : 0
    if (this.mode === 'story') {
      const blend = smoothstep(elapsed,0,this.skyFadeSeconds)
      this.galaxyOpacity = lerp(this.skyFrom.opacity,STORY_OPACITY,blend)
      if (this.replay) this.frameSky(lerp(this.skyFrom.y,COVER_Y,blend),blend)
    } else if (gathering) {
      this.frameSky(lerp(this.skyFrom.y,this.aimY,smoothstep(gather,0,.86)))
      this.galaxyOpacity = this.skyFrom.opacity*(1-smoothstep(gather,.80,1))
    }
    // Slow the two arms behind the photographs without restarting their rotation.
    this.galaxyTime += dt * (.22+.78*smoothstep(this.galaxyOpacity,STORY_OPACITY,1))
    this.tree.group.rotation.y = this.controls.getAzimuthalAngle()
    const scale = DEFAULT_DISTANCE/FOV_REFERENCE
    this.tree.showGalaxy(this.galaxyTime, dpr, this.viewWidth*scale, this.viewHeight*scale,
      this.galaxyOpacity, gather, this.controls.target.y)
  }

  setTheme(index) {
    this.theme = index
    this.tree.setTheme(index)
  }

  setGallery(enabled) {
    this.destination = enabled ? 1 : 0
    this.controls.enabled = false
    this.photos.hovered = null
    this.canvas.style.cursor = 'default'
    if (enabled) this.layoutGallery()
    this.morphFrom = this.spread
    this.morphStart = this.time
    this.restoreDistance(1.42)
    if (enabled) this.photos.prepare(true)
  }

  restoreDistance(duration) {
    const from = this.controls.getDistance()
    this.orbitReset = Math.abs(from-DEFAULT_DISTANCE) < .0001 ? null : { from, start:this.time, duration }
  }

  launch(gold=false) {
    this.bursts++
    this.fireworks.launch(this.time, gold)
    this.onChime('fireworks')
  }

  lightWish() {
    this.tree.uniforms.posted.value = this.time
  }

  sendWish(wish, fade) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.launch(true)
      return Promise.resolve()
    }
    this.restoreDistance(1.2)
    this.fireworks.group.visible = false
    this.flight = new WishFlight(wish,fade)
    return new Promise(resolve => { this.onDelivered = resolve })
  }

  finishWish() {
    if (!this.flight) return
    if (!this.flight.arrived) this.launch(true)
    this.flight.dispose()
    this.flight = null
    this.onDelivered()
    this.onDelivered = null
  }

  // Keep the chosen bearing while returning to the default distance.
  zoomIn(card) {
    this.onChime('photo')
    this.controls.enabled = false
    const center = card.getWorldPosition(new THREE.Vector3())
    const toward = new THREE.Vector3().subVectors(this.camera.position,this.controls.target).normalize()
    const front = center.clone().setY(0).normalize()
    toward.lerp(front,this.spread ? 0 : .43).normalize()
    const distance = FOV_REFERENCE * Math.max(card.scale.y/(this.viewHeight*.60),card.scale.x/(this.viewWidth*.74))
    const to = center.clone().addScaledVector(toward,Math.max(1.45,distance))
    this.focus = {
      card, start: performance.now()*.001, from: this.camera.position.clone(), aim: this.controls.target.clone(),
      to, center,
    }
    this.canvas.classList.add('focusing')
    this.canvas.style.cursor = 'default'
  }

  zoomOut() {
    // Chapters opened from the timeline have no focused 3D card.
    if (!this.focus) return this.restoreDistance(.6)
    const {from,aim} = this.focus
    from.sub(aim).setLength(DEFAULT_DISTANCE).add(aim)
    this.focus.returning = true
    this.focus.start = performance.now()*.001
  }

  moveCamera() {
    const f = this.focus
    const u = smoothstep(this.time - f.start,0,.6)
    const v = f.returning ? 1-u : u
    this.camera.position.lerpVectors(f.from, f.to, v)
    this.camera.lookAt(new THREE.Vector3().lerpVectors(f.aim,f.center,v))
    if (u < 1) return
    if (f.returning) {
      this.focus = null
      this.canvas.classList.remove('focusing')
      this.resumeSpin = this.time + 1.8
      this.controls.enabled = true
      this.canvas.style.cursor = 'grab'
    } else if (!f.open) {
      f.open = true
      this.onPhoto(f.card.userData.item, this.spread === 1)
    }
  }

  updateSky(dt) {
    const azimuth = this.controls.getAzimuthalAngle()
    // Unwrap each increment before damping. A pass through ±π then looks
    // just like any other step, even after several complete revolutions.
    const delta = azimuth - this.lastAzimuth
    this.skyAngle += Math.atan2(Math.sin(delta), Math.cos(delta))
    this.lastAzimuth = azimuth
    this.skyShift = lerp(this.skyShift, this.skyAngle, 1 - Math.exp(-12 * dt))
    const { repeat, offset } = this.background
    offset.x = (1 - repeat.x) / 2 - .11 * this.skyShift
  }

  draw(time) {
    // The reader is opaque and the letter heavily blurs the scene. Reserve
    // high-frequency rendering for an active camera, opening gift or flight.
    if (this.focus?.open && !this.focus.returning && this.time-this.focus.start>1.35) return
    const reading = document.querySelector('#letter-modal[open], #chapter-modal[open]')
    if (reading && time-this.time<1/15 && time-this.gift.start>1.9 && !this.focus?.returning) return
    if (!reading && !this.focus && !this.flight) this.adaptResolution(time-this.time)
    const dt = clamp(time-this.time, 0, .08)
    this.time = time
    const dpr = this.renderer.getPixelRatio()
    if (!this.active) this.drawSky(dt,dpr)
    if (this.active) {
      if (this.focus) this.moveCamera()
      else this.controls.update()
      const elapsed = Math.max(0,time-this.start)
      if (this.warmGallery && elapsed > 1.15) {
        this.warmGallery = false
        this.photos.prepare(true)
      }
      this.photos.uploadNext(this.renderer)
      const previous = this.growth
      this.growth = Math.min(1,elapsed/DRAW_SECONDS)
      if (this.destination !== this.spread) {
        const k = smoothstep(time-this.morphStart,0,1.42)
        this.spread = k === 1 ? this.destination : lerp(this.morphFrom,this.destination,k)
        if (this.spread===this.destination) {
          this.controls.enabled = true
          this.canvas.style.cursor = 'grab'
        }
      }
      if (this.orbitReset) {
        const {start,from,duration} = this.orbitReset
        const k = smoothstep(time-start,0,duration)
        const distance = lerp(from,DEFAULT_DISTANCE,k)
        this.camera.position.sub(this.controls.target).setLength(distance).add(this.controls.target)
        if (k===1) this.orbitReset = null
      }
      if (!this.dragging && !this.focus && time>this.resumeSpin) this.spin += dt*.045*(1-this.spread)
      this.tree.group.rotation.y = this.spin
      this.tree.update(time, elapsed, this.spread, dpr, this.height, this.camera)
      if (this.growth===1) {
        if (previous<1) {
          this.photos.group.visible = this.giftOrbit.visible = true
          this.controls.enabled = true
          this.canvas.tabIndex = 0
          this.canvas.style.cursor = 'grab'
          this.onLit()
        }
        const reveal = smoothstep(elapsed,DRAW_SECONDS,DRAW_SECONDS+.72)
        // Both props keep their angle and radius. Only lift the parcel on
        // the far side of a crossing so its ribbon stays above the snowmen.
        const bearing = this.spin-TREE_START_ANGLE-this.controls.getAzimuthalAngle()
        this.gift.group.position.y = -2.92+.445*smoothstep(Math.sin(bearing),.8,.996)
        this.gift.update(time, reveal, this.spread, this.tree.uniforms.palette.value, this.height*dpr)
        this.snow.update(time, reveal, this.spread, this.tree.uniforms.palette.value, this.height*dpr)
        this.photos.update(time, this.spin, this.camera, this.controls.target, reveal, this.spread, this.focus)
      }
      this.fireworks.update(time, this.viewWidth, this.viewHeight, dpr, this.spread)
    }
    this.updateSky(dt)
    const ambience = this.active ? lerp(.38,1,this.growth)*(1-this.spread) : .38
    this.lights.update(time, dpr, this.camera, ambience)
    this.renderer.render(this.scene,this.camera)
    if (this.flight) {
      const target = this.spread ? {x:this.width*.5,y:this.height*.24} : this.project(this.tree.star)
      if (this.flight.draw(this.renderer,time,this.width,this.height,target,()=>this.launch(true))) {
        this.finishWish()
      }
    }
  }

  project(mesh) {
    const p = mesh.getWorldPosition(new THREE.Vector3()).project(this.camera)
    return {x:(1+p.x)*this.width/2, y:(1-p.y)*this.height/2}
  }

  get ready() {
    return this.active && !this.focus && !this.orbitReset && this.growth === 1 &&
      this.destination === this.spread && !this.photos.changing
  }

  hit(x,y) {
    if (!this.ready) return
    const star = this.project(this.tree.star)
    if (!this.spread && Math.hypot(star.x-x,star.y-y)<Math.max(22,this.height*.04)) return this.tree.star
    this.ray.setFromCamera({x:2*x/this.width-1, y:1-2*y/this.height},this.camera)
    if (!this.spread && this.gift.group.visible) {
      const gift = this.project(this.gift.group)
      const pair = this.project(this.snow.pair)
      const scale = .5*this.height*this.camera.projectionMatrix.elements[5]/this.controls.getDistance()
      const giftDist = Math.hypot(gift.x-x,gift.y-y)
      const snowDist = Math.hypot(pair.x-x,pair.y-y)
      // Keep a small target at each centre even when the tip of the bow
      // grazes a snowman at a low angle. Elsewhere pick the visible surface.
      if (Math.min(snowDist,giftDist)<Math.max(5,.09*scale))
        return snowDist<giftDist ? this.snow.pair : this.gift.group
      const [hit] = this.ray.intersectObjects([this.gift.group,this.snow.pair],true)
      if (hit) return hit.object.parent
      if (snowDist<giftDist && snowDist<Math.max(24,.52*scale))
        return this.snow.pair
      if (giftDist<Math.max(24,.43*scale)) return this.gift.group
    }
    return this.ray.intersectObjects(this.photos.interactive,false)
      .find(hit => hit.object.userData.opacity > .2)?.object
  }

  openGift() {
    if (!this.ready || this.spread) return
    this.resumeSpin = this.time + 1.6
    this.gift.start = this.time
    this.onChime('gift')
    this.onGift(this.project(this.gift.group))
  }

  cuddle() {
    if (!this.ready || this.spread) return
    this.snow.cuddle(this.time)
    this.onChime('snow')
  }

  bindPointers() {
    let down
    const canvas = this.canvas
    canvas.addEventListener('keydown', e => {
      if (!this.ready || this.spread || e.repeat) return
      if (e.key !== 'Enter' && e.code !== 'Space') return
      // The letter takes focus immediately. Do not let this same Enter
      // activate the newly focused close button.
      e.preventDefault()
      if (e.key === 'Enter') this.openGift()
      else this.cuddle()
    })
    canvas.addEventListener('pointerdown', e => {
      if (!this.active || this.growth<1 || e.button!==0) return
      down = e.isPrimary ? { x:e.clientX, y:e.clientY, id:e.pointerId } : null
    })
    canvas.addEventListener('pointermove', e => {
      if (!this.active || this.growth<1 || this.focus) return
      if (down) {
        if (Math.hypot(e.clientX-down.x,e.clientY-down.y) >= 6) down.moved = true
        canvas.style.cursor = 'grabbing'
      }
      if (!down && e.pointerType==='mouse') {
        const hit = this.hit(e.clientX,e.clientY)
        this.photos.hovered = hit
        canvas.style.cursor = hit ? 'pointer' : 'grab'
      }
    })
    canvas.addEventListener('pointerleave', () => { this.photos.hovered = null })
    canvas.addEventListener('pointercancel', () => { down = this.photos.hovered = null })
    canvas.addEventListener('pointerup', e => {
      const start = down
      down = null
      if (!this.active || this.focus) return
      canvas.style.cursor = 'grab'
      this.photos.hovered = null
      const x = e.clientX, y = e.clientY
      if (!start || start.moved || start.id !== e.pointerId || Math.hypot(x-start.x,y-start.y)>=6) return
      const object = this.hit(x,y)
      if (object === this.tree.star) this.onWish()
      else if (object === this.gift.group) this.openGift()
      else if (object === this.snow.pair) this.cuddle()
      else if (object) this.zoomIn(object)
      else {
        this.ripples++
        this.onChime('ripple')
        this.lights.splash(x,y,this.time)
      }
    })
  }

  snapshot() {
    const photos = this.photos.interactive.map(mesh => {
      const { id,order } = mesh.userData.item
      return { ...this.project(mesh), id, order, z:mesh.getWorldPosition(new THREE.Vector3()).project(this.camera).z }
    }).sort((a,b) => a.z-b.z)
    return {
      photos, ready:this.ready, spread:this.spread, theme:this.theme, star:this.project(this.tree.star),
      flight:this.flight?.stage ?? null,
      stage:this.active ? this.tree.drawing.stage : this.mode,
      galaxyOpacity:this.galaxyOpacity, cameraTargetY:this.controls.target.y,
      stroke:this.active ? this.tree.drawing.stroke : 0,
      starLit:this.active && this.tree.star.visible,
      gift:this.giftOrbit.visible && this.gift.group.visible ? this.project(this.gift.group) : null,
      snow:this.giftOrbit.visible && this.snow.group.visible ? {
        ...this.project(this.snow.pair), heart:this.snow.lamps.material.uniforms.pulse.value,
      } : null,
      azimuth:this.controls.getAzimuthalAngle(), spin:this.spin,
      wished:this.tree.uniforms.posted.value<=this.time,
      gold:this.fireworks.uniforms.gold.value,
      distance: this.controls.getDistance(), growth:this.growth, fov:this.camera.fov,
      background: this.scene.background && {
        repeat:this.background.repeat.toArray(), offset:this.background.offset.toArray(),
        width:this.background.image.width, height:this.background.image.height,
      },
      ripples:this.ripples, fireworks:this.bursts,
    }
  }
}
