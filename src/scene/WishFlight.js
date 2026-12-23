import * as THREE from 'three'
import { makeLetter } from './WishLetter.js'

const { smoothstep, lerp } = THREE.MathUtils
const TAKEOFF = 3.45
const ARRIVE = 6.05
const END = 7.35

// The view remains over the actual tree, including its current orbit and theme.
// Dim the middle only while the little letter needs contrast.
function halo() {
  return new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    uniforms:{ center:{value:new THREE.Vector2()}, size:{value:new THREE.Vector2()}, strength:{value:0} },
    transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 v;
      void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      varying vec2 v;
      uniform vec2 center,size;
      uniform float strength;
      void main(){
        vec2 q=(v-center)*size;
        float bloom=exp(-2.2*dot(q,q));
        vec3 c=vec3(.012,.008,.036)+bloom*vec3(.34,.135,.086);
        gl_FragColor=vec4(c,strength*(.38+.53*exp(-dot(v,v))));
      }`,
  }))
}

// A single dynamic point buffer holds glitter from the seal, both trails,
// and the heart-shaped constellation that opens around the destination.
function stardust() {
  const geo = new THREE.BufferGeometry()
  const positions = new THREE.BufferAttribute(new Float32Array(1800*3),3)
  const styles = new THREE.BufferAttribute(new Float32Array(1800*3),3)
  geo.setAttribute('position',positions.setUsage(THREE.DynamicDrawUsage))
  geo.setAttribute('style',styles.setUsage(THREE.DynamicDrawUsage))
  const material = new THREE.ShaderMaterial({
    uniforms:{dpr:{value:1}},transparent:true,depthTest:false,depthWrite:false,
    blending: THREE.AdditiveBlending,
    vertexShader:`
      uniform float dpr;
      attribute vec3 style;
      varying vec3 light;
      void main(){
        light=style;
        gl_PointSize=style.x*dpr;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 light;
      void main(){
        vec2 p=abs(gl_PointCoord*2.-1.);
        float r=dot(p,p);
        float falloff=exp(-4.3*r);
        if(light.x>12.){
          float ray=exp(-76.*min(p.x,p.y)-3.8*max(p.x,p.y));
          falloff=ray+.44*exp(-7.*r)+exp(-145.*r);
        }
        vec3 c=mix(vec3(1.,.42,.39),vec3(1.,.92,.64),light.z);
        gl_FragColor=vec4(c,falloff*light.y);
      }`,
  })
  const mesh = new THREE.Points(geo,material)
  mesh.frustumCulled=false
  mesh.renderOrder=8
  let count = 0
  return {
    mesh,
    add(x,y,size,power,tint) {
      positions.setXYZ(count,x,y,0)
      styles.setXYZ(count++,size,power,tint)
    },
    flush(dpr) {
      material.uniforms.dpr.value=dpr
      geo.setDrawRange(0,count)
      positions.needsUpdate=styles.needsUpdate=true
      count=0
    },
  }
}

// Sample the flight by time, including where a particle left a wing, so that
// the wake is smooth even if frames are dropped or the viewport rotates.
function pathAt(p, t, view) {
  const u = smoothstep(t,TAKEOFF,ARRIVE)
  const arc = Math.sin(Math.PI*u)
  const {width,height,unit,goalX,goalY} = view
  const lift = smoothstep(t,.22,.86)
  p.x = goalX*u - Math.min(width*.185,height*.32)*Math.sin(2*Math.PI*u)*arc
  p.y = lerp(-height*.105,goalY,u) - .17*unit*(1-lift)
      + (1-u)*(.024*unit*Math.sin(t*3.6)+.14*unit*smoothstep(t,2,3.6))
  // Let the writing fill the frame before the envelope folds and the wings open.
  const closeup = 1 + .17 * (1-smoothstep(t,1.93,2.98))
  p.size = unit*closeup*(.58+.42*lift)*(1-.56*smoothstep(t,2.84,3.86))*(1-.84*u)
  // Leave room for a fully extended wing on the outside of the turn.
  const span = (width*.48-Math.abs(p.x))/1.68
  p.size = lerp(p.size, Math.min(p.size,span), smoothstep(t,3.25,3.72))
  return u
}

export class WishFlight {
  constructor(wish, fade) {
    // Prepare the first WebGL frame behind the fading dialog. Only start
    // the clock when it clears, even when texture uploads take a long time.
    this.waiting = true
    fade.then(() => { this.waiting = false })
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(28,1,.1,10000)
    this.letter = makeLetter(wish)
    this.halo = halo()
    this.dust = stardust()
    this.scene.add(this.halo,this.letter.root,this.dust.mesh)
    this.seeds = Array.from({length:1150},(_,i)=>({
      birth:2.96+3.06*i/1150, side:i%2 ? 1 : -1,
      a:Math.random()*Math.PI*2, drift:Math.random(), life:.45+Math.random()*.85,
    }))
  }

  sparks(t,view) {
    const {unit,goalX,goalY} = view
    const point = {}
    const {add} = this.dust
    for (const {birth,side,a,drift,life} of this.seeds) {
      const age = t-birth
      if (age<0 || age>=life) continue
      const u = pathAt(point,birth,view)
      const radius = unit*drift*(.02+.24*age)
      const swirl = 12*u
      const spread = smoothstep(birth,3.12,3.78)*point.size
      const x = point.x + radius*Math.cos(a) + side*spread*(.64+.36*Math.cos(swirl))
      const y = point.y + radius*Math.sin(a) + side*spread*.31*Math.sin(swirl) - .13*unit*age*age
      add(x,y,drift>.96 ? 19 : 1.6+drift*3,(1-age/life)**1.4,side===1 ? .88 : .25)
    }
    const flare = smoothstep(t,2.97,3.20)*(1-smoothstep(t,3.2,3.64))
    if (flare>0) {
      pathAt(point,t,view)
      add(point.x-.045*point.size,point.y-.04*point.size,unit*.46,flare,1)
    }
    const age = t-ARRIVE
    if (age<-.26) return
    const flash = smoothstep(age,-.26,.06)*(1-smoothstep(age,.06,.72))
    add(goalX,goalY,unit*.95,flash*1.7,.95)
    if (age<0) return
    const light = (1-smoothstep(age,.66,1.30))*smoothstep(age,0,.16)
    const radius = Math.min(.52*unit,view.height*.14)*(1-Math.exp(-5*age))
    for (let i=0;i<580;i++) {
      const {a,drift} = this.seeds[i]
      const angle = i*Math.PI*2/580
      const x = Math.sin(angle)**3
      const y = (13*Math.cos(angle)-5*Math.cos(2*angle)-2*Math.cos(3*angle)-Math.cos(4*angle)+2)/16
      const d = drift*radius*(.05+.23*age**3)
      add(goalX+radius*x+d*Math.cos(a),goalY+radius*y+d*Math.sin(a),
        i%31===0 ? 26 : 1.6+drift*3,light*(.45+.55*drift),drift)
    }
  }

  draw(renderer, now, width, height, target, launch) {
    if (!this.waiting) this.start ??= now
    const t = this.waiting ? 0 : now-this.start
    if (!this.arrived && t>=ARRIVE) {
      this.arrived = true
      launch()
    }
    if (t>=END) return true
    this.stage = t<1.95 ? 'letter' : t<3.1 ? 'seal' : t<ARRIVE ? 'flight' : 'heart'
    const camera = this.camera
    camera.aspect = width/height
    camera.position.z = height/(2*Math.tan(camera.fov*Math.PI/360))
    camera.updateProjectionMatrix()
    const unit = Math.min(334,width*.65,height*.40)
    const view = {width,height,unit,goalX:target.x-width/2,goalY:height/2-target.y}
    const p = {}
    const u = pathAt(p,t,view)
    const {root,lid,fold,paper,wax,wings} = this.letter
    root.position.set(p.x,p.y,0)
    root.scale.setScalar(p.size*smoothstep(t,0,.62)*(1-smoothstep(t,5.85,6.08)))
    root.rotation.set(.055*Math.cos(4*t)-.15*u,.23*Math.sin(2*Math.PI*u),
      .034*Math.sin(3*t)+.32*Math.sin(Math.PI*3*u)*Math.sin(Math.PI*u))
    paper.position.y = .50*smoothstep(t,.13,.79)*(1-smoothstep(t,1.95,2.57))
    const closing = smoothstep(t,2.48,3.04)
    lid.rotation.x = .16+(Math.PI-.16)*closing
    fold.renderOrder = closing>.5 ? 6 : 3
    const stamp = smoothstep(t,3.01,3.23)
    wax.scale.setScalar(.224*stamp+.038*Math.sin(Math.PI*stamp))
    const open = smoothstep(t,3.14,3.78)
    const flap = .5-.5*Math.cos(11*Math.max(0,t-3.93))
    for (const {hinge,side} of wings) {
      hinge.scale.setScalar(open)
      hinge.rotation.z = side*(open-1)*.8
      hinge.rotation.y = side*(.16+open*.80*flap)
    }
    const uniforms = this.halo.material.uniforms
    uniforms.center.value.set(2*p.x/width,2*p.y/height)
    uniforms.size.value.set(width/unit*.74,height/unit*.74)
    uniforms.strength.value = smoothstep(t,0,.48)*(1-smoothstep(t,4.2,6.05))
    this.sparks(t,view)
    this.dust.flush(renderer.getPixelRatio())
    const previous = renderer.autoClear
    renderer.autoClear = false
    renderer.render(this.scene,camera)
    renderer.autoClear = previous
    return false
  }

  dispose() {
    const resources = new Set()
    this.scene.traverse(object => {
      if (!object.material) return
      resources.add(object.geometry).add(object.material)
      if (object.material.map) resources.add(object.material.map)
    })
    for (const resource of resources) resource.dispose()
  }
}
