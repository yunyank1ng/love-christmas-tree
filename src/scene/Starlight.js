import * as THREE from 'three'
import { noise } from './SkyMist.js'

const rand = Math.random
function cloud(positions, params, uniforms, vertexShader, fragmentShader, depthTest=true) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute('params',new THREE.Float32BufferAttribute(params,3))
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent:true, depthTest, depthWrite:false, blending:THREE.AdditiveBlending,
  }))
  points.frustumCulled = false
  return points
}

function constellations(mobile, uniforms) {
  const positions = [], params = []
  const count = mobile ? 6700 : 11300
  for (let i=0; i<count; i++) {
    const a = rand()*Math.PI*2, slope = rand()*1.08-.26
    const r = 53+rand()*39
    positions.push(Math.cos(a)*r,slope*r,Math.sin(a)*r)
    const size = rand()**4
    params.push(.85+size*2.65, 0, rand())
  }
  // World-space stars at shorter radii shift against the distant shell
  // as the camera moves, without needing any time-based animation.
  for (let i=0; i<(mobile?680:1420); i++) {
    const a = rand()*Math.PI*2
    const r = 16+rand()*22
    positions.push(Math.cos(a)*r, (rand()-.5)*1.44*r, Math.sin(a)*r)
    params.push(1.1+rand()**3*1.85, 1, rand())
  }
  // Drifting foreground snow occupies the tail of the same point buffer.
  for (let i=0;i<(mobile?145:305);i++) {
    positions.push(rand()*20-10,rand()*12-6,rand()*17-7)
    params.push(1+rand()**2*3,2,rand())
  }
  const stars = cloud(positions,params,uniforms,`
    uniform float time, dpr;
    attribute vec3 params;
    varying vec4 tint;
    void main(){
      vec3 p=position;
      float seed=params.z;
      float size=params.x;
      if(params.y==2.){
        p.y=mod(6.+p.y-time*(.16+.29*seed),12.)-6.;
        p.x+=.28*sin(p.y+time*.33+seed*22.);
        tint=vec4(.8,.88,1.,.29);
      }else{
        vec3 c=mix(vec3(.57,.76,1.),vec3(1.,.96,.8),seed);
        tint=vec4(c,.68*(.34+size*.21));
        if(params.y==1.){
          float depth=-(viewMatrix*vec4(p,1.)).z;
          size*=clamp(43./max(1.,depth),.72,1.3);
          tint.a*=.8*smoothstep(2.,12.,depth);
        }
      }
      gl_PointSize=size*dpr;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,`
    varying vec4 tint;
    void main(){
      vec2 v=abs(2.*gl_PointCoord-1.);
      float r=dot(v,v);
      float k=exp(-3.9*r);
      gl_FragColor=vec4(tint.rgb,k*tint.a);
    }`)
  stars.renderOrder = -10
  return stars
}

// A continuous tilted belt winds around the scene, behind the entire orbit.
// Its dust lives at different radii, so the two layers slide past each other.
const TAU = 2*Math.PI
const beltHeight = angle => 9.2*Math.sin(2*angle) + 1.05*Math.sin(5*angle+.8)
function nebula(uniforms) {
  const vertices = [], texcoords = [], indices = []
  const segments = 160
  for (let i=0; i<=segments; i++) {
    const angle = i*TAU/segments
    for (const side of [-1,1]) {
      vertices.push(31*Math.sin(angle), beltHeight(angle)+10*side, -31*Math.cos(angle))
      texcoords.push(i/segments, side)
    }
    const k = 2*i
    if (i<segments) indices.push(k,k+2,k+1, k+1,k+2,k+3)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(texcoords,2))
  geometry.setIndex(indices)

  const belt = new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms:{...uniforms,field:{value:noise}},
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    side:THREE.DoubleSide, forceSinglePass:true,
    vertexShader: `
      varying vec2 coord;
      varying float sideFade;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        sideFade=.24+.76*smoothstep(.09,.52,abs(gl_Position.x)/max(.1,gl_Position.w));
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying float sideFade;
      uniform float time, amount;
      uniform sampler2D field;
      float sampleField(vec2 p){ return texture2D(field,p/128.).r; }
      void main(){
        vec2 uv=vec2(coord.x*128.+time*.048,coord.y*7.);
        float warp=sampleField(vec2(uv.x,uv.y*.27+time*.023))-.5;
        vec2 p=uv + vec2(.44,2.35)*warp;
        float n=.49*sampleField(p)+.28*sampleField(p*2.+13.)
               +.16*sampleField(p*4.+8.)+.07*sampleField(p*16.);
        float y=coord.y+.29*warp+.12*(n-.5);
        float glow=exp(-6.*y*y)*(.025+.12*n*n);
        float mist=exp(-26.*y*y)*smoothstep(.33,.81,n)*.19;
        float rose=.5-.46*sin(6.283185*coord.x*3.+.86*coord.y+2.*warp);
        vec3 haze=mix(vec3(.34,.17,.38),vec3(.60,.21,.31),rose);
        float fade=1.-smoothstep(.76,1.,abs(coord.y));
        gl_FragColor=vec4(haze,(glow+mist)*sideFade*fade*amount);
      }`,
  }))
  belt.renderOrder = -12
  return belt
}

// Keep depth-dependent snow, the drifting belt dust and the side bokeh in a
// single buffer. Each block has all three populations for a small draw range.
function driftingLights(uniforms) {
  const positions=[], params=[]
  for(let i=0;i<4608;i++){
    const a = rand()*TAU
    if(i%72===0){
      const r=5.6+rand()*5
      positions.push(r*Math.sin(a),rand()*14-7,r*Math.cos(a))
      params.push(11+rand()**1.6*34,2,rand())
    }else if(i%29===0){
      positions.push(rand()*21-10.5,rand()*16-8,rand()*18-9)
      params.push(2.8+rand()**2*6,1,rand())
    }else{
      const r=22+rand()*22
      const scatter=(rand()+rand()+rand()-1.5)*(2.3+rand()*5)
      positions.push(r*Math.sin(a),beltHeight(a)*(r+17)/48+scatter,-r*Math.cos(a))
      params.push(1.1+rand()**3*1.9,0,rand())
    }
  }
  const lights = cloud(positions,params,uniforms,`
    uniform float time, dpr, amount;
    attribute vec3 params;
    varying vec4 tint;
    varying float kind;
    void main(){
      vec3 p=position;
      float seed=params.z;
      float phase=seed*175.;
      float size=params.x;
      kind=params.y;
      if(kind==0.){
        p.x+=.59*sin(time*.12+phase);
        p.y+=.29*cos(time*.14+phase);
        tint=vec4(mix(vec3(.58,.72,1.),vec3(1.,.75,.65),seed),.29);
      }else if(kind==1.){
        p.y=mod(p.y+8.-time*(.30+.52*seed),16.)-8.;
        p.x+=.44*sin(time*.43+phase+p.y*.55);
        tint=vec4(.91,.91,1.,.40);
      }else{
        p.y+=.85*sin(time*.18+phase);
        p.x+=.62*cos(time*.13+phase);
        vec3 c=mix(vec3(.4,.58,1.),vec3(1.,.66,.44),smoothstep(.15,.68,seed));
        tint=vec4(c,.146);
      }
      vec4 eye=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      float side=abs(gl_Position.x)/max(.1,gl_Position.w);
      float edge=smoothstep(.18,.58,side);
      tint.a*=amount*(kind==2. ? edge : .23+.77*edge);
      if(kind>0.) size*=clamp(15./max(1.,-eye.z),.56,1.65);
      gl_PointSize=size*dpr;
    }`,`
    varying vec4 tint;
    varying float kind;
    void main(){
      vec2 p=2.*gl_PointCoord-1.;
      float r=dot(p,p);
      float weight=exp(-r*(kind<.5 ? 4.2 : 5.8));
      if(kind>1.5){
        weight=.5*(1.-smoothstep(.05,.84,r))+.18*exp(-16.*abs(r-.42));
      }
      gl_FragColor=vec4(tint.rgb,weight*tint.a);
    }`)
  lights.renderOrder = -11
  return lights
}

function meteor(uniforms, index) {
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(1,1), new THREE.ShaderMaterial({
    uniforms: {...uniforms, index:{value:index}}, depthWrite:false, transparent:true,
    blending:THREE.AdditiveBlending,
    vertexShader: `
      uniform float time, index;
      varying vec2 v;
      varying float alpha;
      void main(){
        // Each pair shares a cycle and follows two distinct, in-frame paths.
        float phase=max(0.,mod(time,8.7)-index*.18)*.57;
        float seed=fract(floor(time/8.7)*.618);
        v=vec2(uv.x*1.1-.05,uv.y);
        alpha=smoothstep(0.,.16,phase)*(1.-smoothstep(.45,1.,phase));
        vec2 origin=mix(vec2(.72,.71),vec2(-.18,.86),index)+vec2(.16,-.09)*seed;
        vec2 velocity=mix(vec2(.89,.34),vec2(.74,.56),index);
        vec2 head=origin-velocity*phase;
        float lengthX=.49*min(1.,projectionMatrix[0][0]/projectionMatrix[1][1]);
        vec2 offset=vec2(v.x*lengthX,(uv.y-.5)*.042);
        offset.y+=offset.x*velocity.y/velocity.x;
        gl_Position=vec4(head+offset,0.,1.);
      }
    `,
    fragmentShader: `
      varying vec2 v;
      varying float alpha;
      void main(){
        float h=abs(v.y-.5);
        float k=clamp(v.x,0.,1.);
        float energy=(exp(-h*38.)+.18*exp(-h*9.))*smoothstep(-.005,.014,v.x);
        energy+=1.4*exp(-abs(v.x)*150.-h*12.);
        gl_FragColor=vec4(.68,.8,1.,alpha*energy*(1.-k)*(1.-k));
      }`,
  }))
  tail.frustumCulled = false
  tail.renderOrder = -9
  return tail
}

export class Starlight {
  constructor(mobile) {
    this.group = new THREE.Group()
    this.uniforms = { time:{value:0}, dpr:{value:1}, amount:{value:0} }
    this.belt = nebula(this.uniforms)
    this.drift = driftingLights(this.uniforms)
    this.group.add(this.belt,this.drift)
    this.group.add(constellations(mobile,this.uniforms),meteor(this.uniforms,0),meteor(this.uniforms,1))
    this.rings = []
    const positions=[], params=[]
    for (let i=0; i<165; i++) {
      const a = rand()*Math.PI*2
      positions.push(Math.cos(a),Math.sin(a),rand())
      params.push(rand(),rand()**4,rand())
    }
    for (let i=0; i<4; i++) {
      const u = { ...this.uniforms, center:{value:new THREE.Vector2()}, size:{value:new THREE.Vector2()}, start:{value:-10} }
      const ring = cloud(positions,params,u,`
        uniform float time, dpr, start;
        uniform vec2 center, size;
        attribute vec3 params;
        varying vec4 tint;
        void main(){
          float t=clamp((time-start)*.91,0.,1.);
          float radius=(1.-pow(1.-t,3.))*(57.+28.*params.y-12.*params.z);
          vec2 offset=position.xy*radius;
          offset.y-=t*t*18.*params.x;
          gl_Position=vec4(center+2.*offset/size,0.,1.);
          gl_PointSize=dpr*(2.+params.x*6.)*(1.-t*.68);
          tint=vec4(1.,.67+position.z*.28,.32+position.z*.24,1.-smoothstep(.1,.98,t+params.y*.24));
        }`,`
        varying vec4 tint;
        void main(){
          vec2 p=gl_PointCoord*2.-1.;
          gl_FragColor=vec4(tint.rgb,tint.a*exp(-4.*dot(p,p)));
        }`,false)
      ring.renderOrder=16
      this.rings.push(ring)
      this.group.add(ring)
    }
  }

  splash(x,y,time) {
    const ring = this.rings.shift()
    this.rings.push(ring)
    const u = ring.material.uniforms
    u.start.value = time
    u.size.value.set(innerWidth,innerHeight)
    u.center.value.set(x/innerWidth*2-1,1-y/innerHeight*2)
  }

  update(time,dpr,camera,tree=0) {
    this.uniforms.time.value = time
    this.uniforms.dpr.value = dpr
    const narrow = camera?.aspect < .85 || innerWidth < 760
    this.uniforms.amount.value = tree * (narrow ? .47 : 1)
    this.drift.geometry.setDrawRange(0,narrow ? 1728 : 4608)
    this.drift.visible = this.belt.visible = tree > .001
    for(const ring of this.rings) ring.visible = time-ring.material.uniforms.start.value < 1.1
  }
}
