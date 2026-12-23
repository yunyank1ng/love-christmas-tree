import * as THREE from 'three'

// A tiny repeatable noise tile is shared by the distant sky and near clouds.
// Filter it on the GPU so even high density displays have no tiled seams.
function makeNoise() {
  const field = new Uint8Array(128*128)
  let seed = 20251225
  for (let i=0; i<field.length; i++) {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0
    field[i] = seed>>>24
  }
  const texture = new THREE.DataTexture(field,128,128,THREE.RedFormat)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}
export const noise = makeNoise()

// Shared perspective, motion and negative space keep the stars and wisps
// registered on both sides of the invitation, including after rotation.
export const diskProjection = /* glsl */ `
  vec3 projectDisk(vec2 disk, float haze, float tall) {
    float tilt = mix(.295,1.1,tall) + .014*sin(time*.21);
    vec2 span = mix(extent*vec2(.447,.282),extent.yx*vec2(.413,.44),tall);
    vec2 plane = (disk + vec2(0.,haze))*span;
    plane = mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*plane;
    return vec3(plane.x,plane.y+centerY,-disk.y*2.78+haze*2.4);
  }
  float skyWindow(vec2 screen,float tall) {
    vec2 q = abs(screen)*vec2(mix(1.36,.89,tall),1.54);
    float margin = length(q*q);
    float title = 1. - smoothstep(.035,.15,abs(screen.y-.08));
    return mix(.036,1.,smoothstep(.26,.80,margin)) * (1.-.55*tall*title);
  }
`

// The gas occupies a curved surface just under each stellar arm. The
// camera, breathing, differential rotation and foreshortening match the
// individual stars. Only the cloud's narrow footprint needs shading.
export function makeVeil(uniforms) {
  const vertices = [], indices = []
  const count=192
  for (let arm=0;arm<2;arm++) {
    for (let i=0;i<=count;i++) {
      const r=.4+1.04*i/count
      const k=vertices.length/3
      vertices.push(r,-1,arm,r,1,arm)
      if (i<count) indices.push(k,k+2,k+1,k+1,k+2,k+3)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geometry.setIndex(indices)
  const clouds = new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms:{...uniforms,field:{value:noise}},
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    side:THREE.DoubleSide, forceSinglePass:true,
    vertexShader: /* glsl */ `
      uniform float time,alpha,gather,centerY;
      uniform vec2 extent;
      varying vec3 lane;
      varying float strength;
      ${diskProjection}
      void main(){
        float r=position.x;
        float tall=1.-smoothstep(.55,1.27,extent.x/extent.y);
        float winding=log(r)*4.6;
        float az=position.z*3.14159+winding+.43+time*(.028+.012/r);
        float size=(r+position.y*(.152+.058*r))*(1.+.014*sin(time*.67));
        vec2 disk=vec2(cos(az),sin(az))*size;
        vec3 p=projectDisk(disk,0.,tall);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        vec2 screen=gl_Position.xy/gl_Position.w;
        strength=smoothstep(.43,.77,r)*(1.-smoothstep(1.14,1.44,r));
        strength*=skyWindow(screen,tall)*alpha;
        strength*=1.-smoothstep(.02,.58,gather);
        lane=vec3(r,position.y,position.z);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform sampler2D field;
      varying vec3 lane;
      varying float strength;
      float cloud(vec2 p){ return texture2D(field,p*(1./128.)).r; }
      void main(){
        vec2 u=vec2(lane.x*26.+lane.z*54.-time*.11,lane.y*4.1);
        float low=cloud(u*.51)-.5;
        float mist=cloud(u+vec2(0.,low*1.9))-.5;
        vec2 p=u+vec2(.75,2.3)*low+vec2(.33,.81)*mist;
        float f=.43*cloud(p)+.28*cloud(p*2.31+11.)+.19*cloud(p*5.1)+.1*cloud(p*12.);
        float y=lane.y+low*.39+mist*.16+.075*sin(u.x*1.08)+.042*(f-.5);
        float strands=.73+.27*sin(30.*y+6.*f+u.x*.85);
        float wisp=y+.28+.14*sin(.82*u.x+3.*f);
        float seam=y-.12+.16*sin(.64*u.x+1.2*mist);
        float halo=exp(-4.7*y*y)*(.06+.28*f*f);
        float glow=exp(-17.*y*y)*(.16+.68*mist+.25*low)*strands;
        float glare=exp(-74.*seam*seam)*(.33*f*f+.034)*strands;
        float tail=exp(-70.*wisp*wisp)*.21*f*strands;
        float falloff=1.-smoothstep(.65,1.,abs(lane.y));
        float warmth=smoothstep(.1,.9,.46+.33*sin(u.x*.46)+mist*.33+.4*y);
        vec3 hue=mix(vec3(.43,.15,.48),vec3(.92,.36,.37),warmth);
        vec3 light=hue*(halo+max(0.,glow)+tail)+vec3(1.,.65,.39)*glare;
        gl_FragColor=vec4(light,falloff*strength*(.47+.88*f));
      }`,
  }))
  clouds.frustumCulled=false
  clouds.renderOrder=-4
  return clouds
}
