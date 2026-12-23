import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Sweep a slightly convex satin strip around the loop or over the lid.
// The width axis rolls along the curve so the silk catches the light.
function ribbon(side, tail) {
  const path = tail ? [
    [0,.26,.03], [.09,.225,.10], [.15,.235,.21], [.18,.20,.269], [.17,.102,.294],
  ] : [
    [.018,.26,.024], [.122,.389,-.027], [.224,.415,-.035],
    [.254,.353,.004], [.188,.277,.036], [.012,.246,.046],
  ]
  const curve = new THREE.CatmullRomCurve3(path.map(([x,y,z]) => new THREE.Vector3(side*x,y,z)))
  const vertices = [], indices = []
  const steps = tail ? 12 : 24
  for (let i=0; i<=steps; i++) {
    const t = i/steps
    const center = curve.getPoint(t)
    const tangent = curve.getTangent(t)
    const across = tail ? new THREE.Vector3(1,0,0) :
      new THREE.Vector3(-tangent.y,tangent.x,.5+.46*Math.sin(t*6.28))
    const normal = new THREE.Vector3().crossVectors(tangent,across).normalize()
    across.crossVectors(normal,tangent)
    for (let j=0; j<=4; j++) {
      const u = j*.5-1
      const point = center.clone().addScaledVector(across,u*(tail ? .043 : .036))
      point.addScaledVector(normal,.009*(1-u*u))
      if (tail && i===steps) point.y += .034*(1-Math.abs(u))
      vertices.push(...point)
      if (i<steps && j<4) {
        const a = i*5+j
        indices.push(a,a+5,a+1, a+1,a+5,a+6)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry.toNonIndexed()
}

function giftGeometry() {
  const parts = [
    new RoundedBoxGeometry(.61,.34,.49,2,.024).translate(0,-.08,0),
    new RoundedBoxGeometry(.658,.118,.54,2,.018).translate(0,.149,0),
    new RoundedBoxGeometry(.119,.10,.137,3,.042).rotateZ(-.13).translate(0,.265,.047),
    ribbon(-1,false), ribbon(1,false), ribbon(-1,true), ribbon(1,true),
  ]
  // All opaque parts share a single draw call and depth buffer.
  parts.forEach((part,i) => {
    part.deleteAttribute('uv')
    const satin = new Float32Array(part.attributes.position.count).fill(i<2 ? 0 : 1)
    part.setAttribute('satin',new THREE.BufferAttribute(satin,1))
    part.setAttribute('lid',new THREE.BufferAttribute(new Float32Array(satin.length).fill(i ? 1 : 0),1))
  })
  return mergeGeometries(parts)
}

// The scene has no light rig. Shade the velvet paper and gilded silk in
// display RGB, the same color space used by the tree's particle palette.
function makeParcel(uniforms) {
  const mesh = new THREE.Mesh(giftGeometry(),new THREE.ShaderMaterial({
    uniforms, side:THREE.DoubleSide,
    vertexShader: `
      attribute float satin, lid;
      uniform float opening;
      varying vec3 p, n;
      varying float bow;
      void main() {
        p=position;
        // Turn the lid, bows and ribbons as one assembly around its back edge.
        float angle=opening*lid*1.54;
        float c=cos(angle), s=sin(angle);
        mat2 hinge=mat2(c,-s,s,c);
        vec2 pivot=vec2(.09,-.245);
        vec3 opened=vec3(p.x,hinge*(p.yz-pivot)+pivot);
        n=normalMatrix*vec3(normal.x,hinge*normal.yz);
        bow=satin;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(opened,1.);
      }`,
    fragmentShader: `
      uniform vec3 hue;
      uniform float breath, opening;
      varying vec3 p, n;
      varying float bow;
      float star(vec2 q) {
        q=abs(q);
        return exp(-35.*dot(q,q)) + .88*exp(-18.*min(q.x,q.y)-1.8*max(q.x,q.y));
      }
      void main() {
        vec3 N=normalize(n)*(gl_FrontFacing ? 1. : -1.);
        float light=max(0.,dot(N,normalize(vec3(-.58,.81,.74))));
        float rim=pow(1.-abs(N.z),3.);
        float shine=pow(max(0.,dot(N,normalize(vec3(-.35,.35,1.)))),14.);
        vec3 ivory=vec3(1.,.97,.78);
        vec3 gold=mix(vec3(.55,.23,.055),vec3(1.,.79,.40),.21+.79*light);
        gold=mix(gold,ivory,clamp(shine+.66*rim,0.,1.));
        if(bow>.5) {
          gl_FragColor=vec4(gold+.12*ivory,1.);
          return;
        }
        // Gilt bands wrap continuously across the lid and down all four faces.
        float d=min(abs(p.x),abs(p.z));
        float band=1.-smoothstep(.042,.054,d);
        float piping=min(abs(p.y+.22),abs(p.y-.112));
        float trim=1.-smoothstep(.002,.012,piping);
        float shadow=1.-.57*exp(-35.*abs(p.y-.084));
        vec3 paper=vec3(.058,.037,.105)+hue*(.18+.33*light+.43*p.y);
        paper+=.11*shine+.22*rim;
        vec2 face=vec2(abs(p.x),p.y);
        float dust=star((face-vec2(.172,-.067))/.083);
        dust+=.73*star((face-vec2(.244,.01))/.04);
        dust+=.62*star((face-vec2(.101,-.149))/.04);
        paper+=dust*ivory*breath;
        float edge=exp(-220.*abs(d-.038));
        vec3 rgb=mix(paper,gold+ivory*(.38*edge+.11*cos(d*120.)),band);
        rgb=mix(rgb,ivory*.91,max(trim,0.));
        float lightInside = opening*exp(-18.*abs(p.y-.09));
        gl_FragColor=vec4(rgb*shadow+lightInside*ivory,1.);
      }`,
  }))
  mesh.rotation.set(.065,-.29,0)
  return mesh
}

function makeHalo(uniforms) {
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 p;
      void main() {
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec3 hue;
      uniform float breath, opening;
      varying vec2 p;
      void main() {
        float glow=.57*exp(-5.4*dot(p,p));
        float foot=.36*exp(-5.*p.x*p.x-149.*pow(abs(p.y+.30),2.));
        vec2 light=p-vec2(0.,.14);
        float core=opening*exp(-11.*light.x*light.x-52.*light.y*light.y);
        vec3 beam=mix(hue,vec3(1.,.68,.33),.42)*(glow+foot)*breath;
        gl_FragColor=vec4(beam+vec3(1.,.76,.48)*core,1.);
      }`,
  }))
  halo.raycast = () => {}
  return halo
}

// A small fountain of sparks stays attached to the moving parcel.
function makeSparks(uniforms) {
  const points = new THREE.BufferGeometry()
  const seeds = []
  for (let i=0; i<24; i++) seeds.push(Math.sin(i*2.4),Math.cos(i*2.4),i/24)
  points.setAttribute('position',new THREE.Float32BufferAttribute(seeds,3))
  const sparks = new THREE.Points(points,new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader: `
      uniform float age, viewport;
      varying float fade;
      void main(){
        float u=clamp((age-.14-position.z*.32)/.82,0.,1.);
        vec3 p=vec3(position.x*(.07+u*.48),.12+(1.8+.47*position.y)*u-.68*u*u,.25+.38*u*position.y);
        vec4 point=projectionMatrix*modelViewMatrix*vec4(p,1.);
        fade=sin(3.14159265*u);
        gl_PointSize=max(1.,viewport*.12*fade/point.w);
        gl_Position=point;
      }`,
    fragmentShader: `
      varying float fade;
      void main(){
        vec2 q=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.8,.55,fade*(exp(-19.*dot(q,q))+.6*exp(-120.*dot(q,q))));
      }`,
  }))
  sparks.raycast=()=>{}
  return sparks
}

export class GiftBox {
  constructor() {
    this.group = new THREE.Group()
    this.group.visible = false
    this.start = -Infinity
    this.uniforms = {
      hue:{value:new THREE.Color()}, breath:{value:1}, opening:{value:0},
      age:{value:0}, viewport:{value:1},
    }
    this.sparks = makeSparks(this.uniforms)
    this.group.add(makeParcel(this.uniforms),makeHalo(this.uniforms),this.sparks)
  }

  update(time,appearance,spread,palette,viewport) {
    const { smoothstep } = THREE.MathUtils
    const reveal = appearance*(1-smoothstep(spread,0,.42))
    this.group.visible = reveal>.001
    if (!this.group.visible) return
    const age = time - this.start
    const open = smoothstep(age,.09,.56)*(1-smoothstep(age,1.18,1.8))
    this.group.scale.setScalar(reveal*(1+.07*open))
    this.uniforms.opening.value = open
    this.sparks.visible = age<1.3
    if (this.sparks.visible) {
      this.uniforms.age.value = age
      this.uniforms.viewport.value = viewport
    }
    this.uniforms.hue.value.copy(palette[1]).lerp(palette[2],.17)
    this.uniforms.breath.value = 1+.19*Math.sin(time*1.84)
  }
}
