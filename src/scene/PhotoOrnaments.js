import * as THREE from 'three'

const { smoothstep, lerp } = THREE.MathUtils
const TAU = Math.PI*2
function shuffle(source) {
  const copy = source.slice()
  for (let end=copy.length-1; end>0; end--) {
    const j = Math.floor(Math.random()*(end+1))
    const current = copy[end]
    copy[end] = copy[j]
    copy[j] = current
  }
  return copy
}

// Preserve the entire photograph. The glass bevel, rim, glints and hanger
// occupy the extra margin of the same quad, independent of its aspect.
const frameShader = /* glsl */ `
  uniform sampler2D photo;
  uniform vec2 bounds;
  uniform float time, fade, seed, gallery, pearl, hot;
  varying vec2 v;
  void main(){
    vec2 p = (v-.5)*2.;
    vec2 q = p/bounds;
    vec2 gap = abs(p)-bounds;
    // Work in physical pixels so portrait and landscape edges stay equally fine.
    vec2 px = max(fwidth(p), vec2(.0001));
    vec2 edge = gap / px;
    float d = max(edge.x,edge.y);
    float rim = clamp(.033/min(px.x,px.y), .85, 2.2);
    float shine = sin(time*1.42+seed*5.+p.x*2.5+p.y*4.2);
    vec3 gold = mix(vec3(.86,.39,.09),vec3(1.,.86,.52),.52+shine*.41);
    gold = mix(gold,vec3(1.,.65,.61)+.18*shine,pearl*gallery);
    float bevel = 1.-smoothstep(.0,.62,abs(d/rim-.39));
    float tip = length(edge-vec2(.5*rim));
    gold *= .74+.63*bevel+.58*exp(-1.2*tip);
    gold+=hot*vec3(.55,.45,.26);
    vec3 image = texture2D(photo, q*.5+.5).rgb;
    image += .022*pow(max(0.,sin(.95*q.x-q.y+.16*shine)),12.);
    vec3 color = mix(image,gold,smoothstep(-.43,.43,d));
    float a = 1.-smoothstep(rim-.46,rim+.46,d);
    if (p.y>bounds.y) {
      float hook = length(vec2(p.x,p.y-bounds.y-.092));
      float aa = max(.004,.52*px.y);
      a = max(a,(1.-gallery)*(1.-smoothstep(.014-aa,.014+aa,abs(hook-.051))));
    }
    // A fine blush glint picks out the nine gallery-only photographs.
    float gleam = (hot+.27*pearl*gallery)*exp(-.56*max(0.,d));
    a=max(a,gleam);
    if (a*fade<.025) discard;
    gl_FragColor=vec4(color,a*fade);
    #include <colorspace_fragment>
  }`

function makeCard(item, geo, seed) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      photo:{value:null}, hot:{value:0}, bounds:{value:new THREE.Vector2()}, time:{value:0},
      seed:{value:seed}, fade:{value:0}, gallery:{value:0}, pearl:{value:item.order ? 0 : 1},
    },
    transparent:true, depthWrite:true, depthTest:true,
    vertexShader: `
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: frameShader,
  })
  const card = new THREE.Mesh(geo,mat)
  card.userData = {
    item, seed, tree:new THREE.Vector3(), gallery:new THREE.Vector3(),
    origin:new THREE.Vector3(Math.sin(seed*3.7),Math.sin(seed*2.3)*2.4,Math.cos(seed*3.7)),
    width:Math.min(1,item.aspect), height:Math.min(1,1/item.aspect),
  }
  const {width,height} = card.userData
  mat.uniforms.bounds.value.set(width/(width+.19),height/(height+.19))
  // Fill depth before the additive dust. Only particles nearer than the
  // photograph can shine across it. Discarded corners leave no depth mask.
  card.renderOrder=-3
  return card
}

const up = new THREE.Vector3(0,1,0)
export class PhotoOrnaments {
  constructor(data) {
    this.group = new THREE.Group()
    const geo = new THREE.PlaneGeometry(1,1)
    this.loader = new THREE.TextureLoader()
    this.uploads = []
    this.cards = data.gallery.items.map((item, i) => makeCard(item,geo,i*1.31))
    this.treeCards = this.cards.filter(card => card.userData.item.order != null)
    this.count = data.treeOrnamentCount
    this.group.add(...this.cards)
    this.interactive = []
    this.select()
    this.vector = new THREE.Vector3()
    this.axis = new THREE.Vector3()
    this.lastTime = 0
    this.galleryAngle = 0
  }

  select() {
    const pool = shuffle(this.treeCards.filter(card=>!card.userData.selected))
    if (pool.length < this.count) pool.push(...shuffle(this.treeCards.filter(card=>card.userData.selected)))
    this.chosen = pool.slice(0,this.count)
    for (const card of this.cards) card.userData.selected = false
    // Stagger the hooks in the clear spaces between turns of the ribbon.
    // The lowest frames still clear the raised branch tips as they sway.
    let index = 0
    for (const [radius, start, heights] of [
      [.93, -.78, [1.47, 1.63]],
      [1.32, .13, [.35, .30, .72]],
      [1.80, -1.03, [-1.13, -.76, -.64]],
      [2.15, -.26, [-1.46, -1.93, -1.68, -1.78]],
    ]) {
      for(const [i, height] of heights.entries()) {
        const card=this.chosen[index++]
        if(!card) break
        const angle = start + i*TAU/heights.length
        card.userData.selected=true
        card.userData.tree.set(Math.sin(angle)*radius,height,Math.cos(angle)*radius)
      }
    }
  }

  prepare(all=false) {
    for (const card of all ? this.cards : this.chosen) {
      const uniform = card.material.uniforms.photo
      if (uniform.value || card.userData.loading) continue
      card.userData.loading = true
      this.loader.load(card.userData.item.thumb, map => {
        map.colorSpace = THREE.SRGBColorSpace
        this.uploads.push({card, map})
      }, undefined, () => { card.userData.loading = false })
    }
  }

  // Expose each texture to the shader only after its upload. The first
  // spread can otherwise force dozens of mipmap builds in one draw.
  uploadNext(renderer) {
    if (!this.uploads.length) return
    const selected = this.uploads.findIndex(entry => entry.card.userData.selected)
    const [{card, map}] = this.uploads.splice(Math.max(0,selected), 1)
    renderer.initTexture(map)
    card.material.uniforms.photo.value = map
    card.userData.loading = false
  }

  reshuffle(time) {
    this.changing = true
    this.changed = false
    this.start = time
  }

  layout(w,h,offset,distance) {
    // Five shallow arcs (8 / 9 / 9 / 9 / 8). Transpose on phones so the nine
    // portraits remain together, with room above and below for the controls.
    const portrait = w < h
    const lanes = 5
    const perLane = Math.ceil(this.cards.length/lanes)
    const gaps = perLane*lanes - this.cards.length
    const cols = portrait ? lanes : perLane
    const rows = portrait ? perLane : lanes
    const dx = Math.min(w*.915/cols,h*.32)
    const dy = Math.min(h*(portrait ? .99 : .94)/rows,dx*1.55)
    let i = 0
    for (let lane=0; lane<lanes; lane++) {
      const short = lane < Math.ceil(gaps/2) || lane >= lanes-Math.floor(gaps/2)
      const length = short ? perLane-1 : perLane
      for(let j=0; j<length; j++) {
        const card = this.cards[i++]
        const {width,height,seed,gallery,item} = card.userData
        const along = j - (length-1)*.5
        const bend = .32 * (2*along/perLane)**2 - .10
        const across = lane - (lanes-1)*.5 + bend
        const x = portrait ? across : along
        const y = portrait ? along : across
        const z = .72*(2*x/cols)**2 + .17*Math.sin(seed*2) + (item.order ? 0 : .22)
        const depth = 1-z/distance
        gallery.set(x*dx*depth,(offset-y*dy)*depth,z)
        card.userData.gallerySize = Math.min(dx*.81/width,dy*.792/height)*depth
        card.userData.delay = .16*Math.min(1,Math.hypot(2*x/cols,2*y/rows))
      }
    }
  }

  update(time,spin,camera,target,reveal,spread,focus) {
    const approach = 1-Math.exp(-12*(time-this.lastTime))
    this.lastTime = time
    let switchScale = 1
    if(this.changing){
      const t = time-this.start
      switchScale = smoothstep(Math.abs(t-.28),0,.28)
      if(t>=.28 && !this.changed) {
        this.select()
        this.prepare()
        this.changed = true
      }
      if(t>.56) this.changing=false
    }
    this.interactive = []
    const {axis,vector} = this
    axis.copy(camera.position).setY(0).normalize()
    // Anchor the unfolded photographs in world space at the opening bearing.
    if (spread===0 && !focus) this.galleryAngle = Math.atan2(axis.x,axis.z)
    for (const card of this.cards) {
      const { tree,gallery,origin,selected,width,height,seed,delay } = card.userData
      const u=card.material.uniforms
      const t = smoothstep(spread,delay,.84+delay)
      const show = selected ? switchScale : smoothstep(t,.12,.79)
      u.hot.value = lerp(u.hot.value, card===this.hovered && !focus ? 1 : 0, approach)
      card.visible = show>.001 && reveal>.001 && !!u.photo.value?.image
      if (!card.visible) continue
      // The unfolded gallery and the selected close-up sit in front of the
      // nebula. In tree mode the cards share the depth of the branches.
      card.renderOrder = spread>.5 || focus?.card===card ? 2 : -3
      if (focus) {
        const fade = smoothstep(time-focus.start,0,.45)
        u.fade.value = lerp(card.userData.opacity, focus.card===card ? 1 : 0, focus.returning ? 1-fade : fade)
      } else {
        const turn = Math.sin(t*Math.PI)
        const pos = card.position.copy(selected ? tree : origin).applyAxisAngle(up,spin+turn*1.25)
        const radius = Math.max(.1,Math.hypot(pos.x,pos.z))
        const front = smoothstep(axis.dot(pos)/radius,-.36,.36)
        card.userData.tilt = (pos.x*axis.z-pos.z*axis.x)/radius*.47*(1-spread)
        pos.lerp(vector.copy(gallery).applyAxisAngle(up,this.galleryAngle).add(target),t)
        pos.y+=Math.sin(time*.84+seed)*(.046-.030*t)+turn*.43
        const scale = lerp(.525+.039*Math.cos(seed), card.userData.gallerySize,t)*reveal*show*(1+.067*u.hot.value)
        card.scale.set((width+.19)*scale,(height+.19)*scale,1)
        u.fade.value = lerp(.07+.93*front,1,t)*show*reveal
        card.userData.opacity = u.fade.value
        u.gallery.value = spread
      }
      u.time.value=time
      card.quaternion.copy(camera.quaternion)
      const settle = focus ? smoothstep(time-focus.start,0,.6) : 0
      const sway = focus?.returning ? settle : 1-settle
      card.rotateZ(Math.sin(seed+time*.33)*.069*(1-spread)*sway)
      card.rotateY((card.userData.tilt+Math.cos(seed+time*.3)*.072)*sway)
      if (!focus || focus.card===card) this.interactive.push(card)
    }
  }
}
