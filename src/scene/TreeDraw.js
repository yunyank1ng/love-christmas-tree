import * as THREE from 'three'

const { clamp, lerp, smoothstep } = THREE.MathUtils
const RISE = 1.2
const DESCENT = 5
const LAUNCH = RISE + DESCENT
const IMPACT = LAUNCH + 1.02
export const DRAW_SECONDS = LAUNCH + 1.3

// The pen, gold filament and dust all sample this same curve in tree space.
export const canopyFloor = -2.35
export const angleAt = t => 2 * Math.PI * (.37 + 4.32 * t)
export const radiusAt = t => .075 + 2.43 * t ** .92
export const heightAt = t => 3.07 + (canopyFloor - 3.07) * t

function strokeAt(seconds) {
  const t = clamp((seconds - RISE) / DESCENT, 0, 1)
  // Ease the growing circumference a little towards the last turn.
  return t + .16 * t * (1 - t)
}

function positionAt(p, seconds) {
  if (seconds < RISE) {
    const t = seconds / RISE
    const r = .075 * t + .067 * Math.sin(Math.PI * t)
    const a = angleAt(0) + 8 * (t - 1)
    return p.set(r*Math.cos(a), lerp(-3.17, heightAt(0), 1 - (1-t)**1.45), r*Math.sin(a))
  }
  if (seconds < LAUNCH) {
    const t = strokeAt(seconds)
    return p.set(radiusAt(t)*Math.cos(angleAt(t)), heightAt(t), radiusAt(t)*Math.sin(angleAt(t)))
  }
  const t = clamp((seconds-LAUNCH)/(IMPACT-LAUNCH),0,1)
  return p.set(0, lerp(-3.17,3.35,t*(.55+.45*t)), 0)
}

// Emit sparks at their historical 3D positions. This preserves the curved
// wake around the back of the tree even when frames are far apart.
function makeWake(uniforms) {
  const points = [], params = []
  const point = new THREE.Vector3()
  for (let i=0; i<7400; i++) {
    const birth = i/7400*IMPACT
    positionAt(point,birth)
    const fine = i%3===0
    const life = fine ? .12 : .26 + Math.random()*.45
    const scatter = fine ? .036 : .18 + Math.random()**2 * .96
    points.push(...point)
    params.push(birth,life,scatter,Math.random())
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  geometry.setAttribute('params',new THREE.Float32BufferAttribute(params,4))
  const wake = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader: `
      uniform float elapsed, dpr, resolution;
      attribute vec4 params;
      varying vec4 tint;
      void main(){
        float age = elapsed-params.x;
        float t = age/params.y;
        if(t<0. || t>1.){
          gl_Position=vec4(2.,2.,2.,1.);
          gl_PointSize=1.;
          return;
        }
        float seed=params.w;
        float a=seed*127.+t*2.5;
        vec3 drift=vec3(cos(a),sin(seed*85.),sin(a))*params.z*(age+.009);
        drift.y-=.58*age*age;
        vec4 eye=modelViewMatrix*vec4(position+drift,1.);
        gl_Position=projectionMatrix*eye;
        float scale=resolution*projectionMatrix[1][1]*.006/max(1.,-eye.z);
        gl_PointSize=max(1.1*dpr,(2.+4.6*seed*seed)*scale*(1.-.53*t));
        vec3 color=mix(vec3(1.,.44,.26),vec3(1.,.94,.72),seed);
        tint=vec4(color,(1.-t)*(1.-t)*(.6+seed));
      }`,
    fragmentShader: `
      varying vec4 tint;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(tint.rgb,tint.a*exp(-4.8*dot(p,p)));
      }`,
  }))
  wake.renderOrder=1
  return wake
}

function makeHead(uniforms) {
  const head = new THREE.Mesh(new THREE.PlaneGeometry(1.9,1.9),new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 uvPoint;
      void main(){
        uvPoint=uv*2.-1.;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=position.xy;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      uniform float power;
      varying vec2 uvPoint;
      void main(){
        vec2 p=abs(uvPoint);
        float r=length(p);
        float spike=exp(-128.*min(p.x,p.y)-4.5*max(p.x,p.y));
        float star=exp(-96.*abs(p.x-p.y)-8.*r);
        vec3 light=vec3(1.,.64,.28)*(.45*exp(-5.*r)+.92*exp(-16.*r));
        light+=vec3(1.,.88,.63)*(spike+.7*star+2.3*exp(-255.*r*r));
        gl_FragColor=vec4(light,power*(1.-smoothstep(.72,1.,r)));
      }`,
  }))
  head.renderOrder=2
  return head
}

export class TreeDraw {
  constructor({dpr,resolution}) {
    this.group = new THREE.Group()
    this.group.visible = false
    this.uniforms = { elapsed:{ value:0 }, power:{ value:0 }, dpr, resolution }
    this.head = makeHead(this.uniforms)
    this.group.add(makeWake(this.uniforms), this.head)
  }

  // The last point of the galaxy is also the first point of the rising trail.
  gather(progress) {
    this.group.visible = progress > .7
    if (!this.group.visible) return
    this.uniforms.elapsed.value = 0
    this.uniforms.power.value = smoothstep(progress,.7,.99)
    positionAt(this.head.position,0)
  }

  update(seconds) {
    this.stroke = strokeAt(seconds)
    this.star = smoothstep(seconds,IMPACT,DRAW_SECONDS)
    this.stage = seconds<RISE ? 'rise' : seconds<LAUNCH ? 'spiral' : seconds<DRAW_SECONDS ? 'ignite' : 'tree'
    this.group.visible = seconds<DRAW_SECONDS
    if (!this.group.visible) return
    this.uniforms.elapsed.value = seconds
    this.uniforms.power.value = seconds<LAUNCH
      ? 1-smoothstep(seconds,LAUNCH-.08,LAUNCH)
      : smoothstep(seconds,LAUNCH,LAUNCH+.09)*(1-this.star)
    positionAt(this.head.position,seconds)
  }
}
