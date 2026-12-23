import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { smoothstep } = THREE.MathUtils
const snow = 0xfff8ef, coal = 0x331c30, berry = 0xd62e48, rose = 0xff8caa

// The two figures pivot separately at their feet. Bake the small parts and
// their colours together so the pair only needs two opaque draw calls.
function snowman(left, material) {
  const parts = []
  const wool = left ? berry : rose
  const side = left ? -1 : 1
  function paint(shape, color, accent=0) {
    const geo = shape.index ? shape.toNonIndexed() : shape
    geo.deleteAttribute('uv')
    const tint = new THREE.Color(color).convertLinearToSRGB()
    const n = geo.attributes.position.count
    const values = new Float32Array(n*4)
    for (let i=0; i<n; i++) {
      tint.toArray(values,4*i)
      values[4*i+3] = accent
    }
    geo.setAttribute('tint',new THREE.BufferAttribute(values,4))
    parts.push(geo)
  }
  function ball(color,x,y,z,rx,ry,rz,accent=0,angle=0) {
    const detail = rx>.15 ? 28 : 14
    const geo = new THREE.SphereGeometry(1,detail,detail*.64)
    paint(geo.scale(rx,ry,rz).rotateZ(angle).translate(x,y,z),color,accent)
  }
  function cord(color,radius,points,accent=0) {
    const path = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)))
    paint(new THREE.TubeGeometry(path,16,radius,8),color,accent)
  }
  const collar = (y,r,w,color,accent=0) => paint(
    new THREE.TorusGeometry(r,w,10,36).rotateX(Math.PI/2).translate(0,y,0),color,accent)

  ball(snow,0,.218,0,.267,.237,.241)
  ball(snow,0,.556,0,.227,.207,.211)
  for (const d of [-1,1]) {
    ball(coal,d*.084,.572,.196,.021,.028,.017)
    ball(0xffffff,d*.084-.006,.583,.211,.006,.006,.005)
    ball(0xff9290,d*.131,.518,.166,.045,.023,.016)
  }
  paint(new THREE.CylinderGeometry(.007,.035,.116,12)
    .rotateX(1.68).translate(0,.541,.253),0xff8628)
  cord(coal,.007,[[-.059,.498,.193],[0,.479,.198],[.059,.498,.193]])
  for (const [y,z] of [[.255,.24],[.153,.232]]) ball(coal,0,y,z,.021,.021,.013)
  // Tucked mittens and a soft scarf with a contrasting hem.
  for (const d of [-1,1]) ball(snow,d*.234,.24,.076,.069,.095,.078,0,-d*.56)
  collar(.389,.172,.058,wool,.48)
  collar(.366,.175,.044,wool,.46)
  collar(.403,.224,.006,0xffdc97)
  cord(wool,.042,[[side*.124,.382,.161],[side*.13,.30,.215],
    [side*.155,.215,.197],[side*.182,.161,.18]],.48)
  ball(0xffe7b8,side*.178,.17,.18,.045,.013,.045,0,side*.42)
  if (left) {
    // Staggered, tapering rings give the cap a folded tip and a low pompom.
    const hat = new THREE.CylinderGeometry(1,1,1,32,5,true)
    const rings = [[-.259,.781,.021],[-.229,.835,.062],[-.146,.872,.092],
      [-.062,.827,.146],[-.017,.76,.186],[0,.677,.199]]
    const pos = hat.attributes.position
    for (let i=0;i<pos.count;i++) {
      const [x,y,r] = rings[Math.floor(i/33)]
      pos.setXYZ(i,x+pos.getX(i)*r,y,pos.getZ(i)*r)
    }
    hat.computeVertexNormals()
    paint(hat,berry,.29)
    collar(.679,.191,.05,0xfff4e1)
    ball(snow,-.262,.764,.015,.073,.072,.07)
  } else {
    cord(0xffbc77,.022,[[-.226,.56,0],[-.16,.726,0],[0,.782,0],[.16,.726,0],[.226,.56,0]])
    for (const d of [-1,1]) {
      ball(rose,d*.215,.563,.01,.067,.095,.097,.64)
      ball(0xffefc5,d*.218,.566,.102,.026,.028,.013)
    }
  }
  return new THREE.Mesh(mergeGeometries(parts),material)
}

function porcelain() {
  return new THREE.ShaderMaterial({
    uniforms:{accent:{value:new THREE.Color()}},
    vertexShader:`
      attribute vec4 tint;
      varying vec4 dye;
      varying vec3 n;
      varying float y;
      void main(){
        dye=tint;
        n=normalMatrix*normal;
        y=position.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 accent;
      varying vec4 dye;
      varying vec3 n;
      varying float y;
      void main(){
        vec3 N=normalize(n);
        float key=dot(N,normalize(vec3(-.47,.76,.68)));
        float edge=pow(1.-clamp(N.z,0.,1.),3.);
        float occlusion=1.-.27*exp(-38.*abs(y-.356))-.27*exp(-19.*abs(y));
        vec3 tint=mix(dye.rgb,accent,dye.a);
        vec3 shade=mix(vec3(.48,.44,.58),vec3(1.12,1.04,.96),smoothstep(-.83,.88,key));
        vec3 rim=mix(vec3(1.,.64,.35),accent,.42);
        gl_FragColor=vec4(tint*shade*occlusion+rim*(.26*edge+.12*max(0.,N.x)),1.);
      }`,
  })
}

// Four small lamps sit on the ring, one per anniversary.
// The connecting pin lights, warm pools and heart share the same point buffer.
function garland(anchor) {
  const positions = [], attributes = []
  function add(x,y,z,diameter,kind) {
    positions.push(x,y,z)
    attributes.push(diameter,kind)
  }
  const radius = 2.37
  for (const [a,size] of [[-2.08,.19],[-.025,.15],[.648,.21],[2.03,.15]]) {
    add(radius*Math.sin(a),-3.155+size*.5,radius*Math.cos(a),size*3.7,1)
  }
  for (let i=0;i<120;i++) {
    const a = i*Math.PI/60
    add(radius*Math.sin(a),-3.16+.015*Math.cos(a*21),radius*Math.cos(a),i%3 ? .052 : .096,0)
  }
  add(anchor.x,-3.17,anchor.z+.15,1.69,2)
  add(anchor.x,anchor.y+.395,anchor.z,.96,3)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute('params',new THREE.Float32BufferAttribute(attributes,2))
  const material = new THREE.ShaderMaterial({
    // Transparent pixels emit light, the solid heart can cover bright dust.
    transparent:true,depthWrite:false,blending:THREE.CustomBlending,
    blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    uniforms:{time:{value:0},height:{value:0},reveal:{value:0},pulse:{value:0},lift:{value:0}},
    vertexShader:`
      attribute vec2 params;
      uniform float height,time,reveal,pulse,lift;
      varying float kind,light;
      void main(){
        vec3 p=position;
        kind=params.y;
        float wave=cos(4.2*p.x-time*2.45);
        light=reveal*(.82+.18*wave);
        if(kind>2.5) {
          p.y+=lift;
          light=reveal*pulse;
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float pixels=height*projectionMatrix[1][1]*.5/(-view.z);
        gl_PointSize=max(2.,params.x*pixels*(kind>2.5 ? pulse : 1.));
        // Keep the floating heart legible when a photo passes in front.
        if(kind>2.5) gl_Position.z=0.;
      }`,
    fragmentShader:`
      varying float kind,light;
      void main(){
        vec2 p=vec2(1.,-1.)*(2.*gl_PointCoord-1.);
        float r=dot(p,p);
        vec3 gold=vec3(1.,.58,.24);
        vec3 c;
        float opacity=0.;
        if(kind<.5) c=gold*exp(-6.*r);
        else if(kind<1.5) {
          vec2 q=p*3.7;
          float a=mod(atan(q.x,q.y)+.628319,1.256637)-.628319;
          float d=length(q)*(cos(a)+2.05*abs(sin(a)));
          float aa=max(.05,fwidth(d)*.52);
          c=gold*(.55*exp(-5.2*r)+.33*exp(-21.*r));
          vec3 core=mix(vec3(1.,.87,.56),vec3(1.,.50,.13),smoothstep(.18,1.,d));
          c+=core*(1.-smoothstep(1.-aa,1.+aa,d));
        } else if(kind<2.5) c=vec3(1.,.53,.35)*.4*exp(-4.*p.x*p.x-83.*p.y*p.y);
        else {
          vec2 q=p*3.;
          q.x=abs(q.x);
          q.y+=.23-.79*sqrt(q.x);
          float d=length(q);
          float aa=max(.04,fwidth(d)*.48);
          opacity=.98*(1.-smoothstep(.82-aa,.82+aa,d));
          vec2 shine=p+vec2(.118,-.126);
          vec3 enamel=mix(vec3(.79,.018,.12),vec3(1.,.39,.49),smoothstep(-.33,.23,p.y));
          enamel+=vec3(.74,.72,.55)*exp(-460.*dot(shine,shine));
          enamel+=vec3(.42,.25,.13)*smoothstep(.55,.85,d);
          c=enamel*opacity+vec3(1.,.19,.13)*.49*(1.-opacity)*exp(-5.*r);
        }
        gl_FragColor=vec4(c,opacity)*light;
      }`,
  })
  return new THREE.Points(geo,material)
}

export class SnowPair {
  constructor() {
    this.group = new THREE.Group()
    this.pair = new THREE.Group()
    this.pair.position.set(-.90,-2.72,1.49)
    const material = porcelain()
    this.left = snowman(true,material)
    this.right = snowman(false,material)
    this.left.position.set(-.274,-.446,0)
    this.right.position.set(.263,-.446,.056)
    this.right.scale.setScalar(.89)
    this.pair.add(this.left,this.right)
    this.lamps = garland(this.pair.position)
    this.group.add(this.pair,this.lamps)
    this.start = -Infinity
  }

  cuddle(time) {
    this.start = time
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  update(time,appearance,spread,palette,height) {
    const reveal = appearance*(1-smoothstep(spread,0,.42))
    this.group.visible = reveal>.001
    if (!this.group.visible) {
      this.start = -Infinity
      return
    }
    const t = time-this.start
    const together = smoothstep(t,0,.55)*(1-smoothstep(t,1.56,2.42))
    const lean = this.reduced ? 0 : together
    this.pair.scale.setScalar(reveal)
    this.left.rotation.set(-.15,.22+.19*lean,-.026-.078*lean)
    this.right.rotation.set(-.15,-.2-.19*lean,.035+.09*lean)
    this.left.material.uniforms.accent.value.copy(palette[1])
    const u = this.lamps.material.uniforms
    u.time.value = time
    u.height.value = height
    u.reveal.value = reveal
    u.pulse.value = smoothstep(t,.18,.65)*(1-smoothstep(t,1.7,2.42))
    u.lift.value = this.reduced ? .14 : .42*smoothstep(t,.22,2.42)
  }
}
