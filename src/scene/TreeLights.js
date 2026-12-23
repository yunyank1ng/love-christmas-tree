import * as THREE from 'three'
import { angleAt, radiusAt, heightAt } from './TreeDraw.js'

// Each branch has a dim pool of colour and one pinpoint at its tip.
// The lamps use the same coordinates and ignition times as the needles.
export function makeTreeLights(uniforms) {
  const geometry = new THREE.BufferGeometry()
  const material = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 light;
      uniform float time, stroke, spread, resolution, ignition;
      uniform vec3 palette[5];
      varying vec3 colour;
      varying float bulb, bright;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        float pixels=resolution*.5*projectionMatrix[1][1]/max(1.,-eye.z);
        float z=(mat3(modelViewMatrix)*vec3(position.x,0.,position.z)).z;
        float front=smoothstep(-.45,.36,z);
        float at=light.x;
        float seed=light.y;
        bulb=light.z;
        float appear=smoothstep(at,at+.045,stroke)*(1.-smoothstep(.0,.38,spread));
        float shimmer=.5+.5*sin(time*(1.05+seed*.88)+seed*103.);
        float wave=ignition-at;
        float pulse=exp(-61.*wave*wave);
        bright=appear*(.25+front*.75)*(.82+.27*shimmer+.94*pulse);
        gl_PointSize=max(1.,pixels*light.w);
        colour=mix(palette[1],palette[2],.18+seed*.22);
        if(bulb>.5){
          colour=mix(palette[3],palette[4],.16+seed*.35);
          if(bulb<1.5){
            colour=mix(colour,palette[1],seed*.67);
            bright*=.36+.47*shimmer;
          }
        }
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 colour;
      varying float bulb, bright;
      void main(){
        vec2 p=abs(gl_PointCoord*2.-1.);
        float d=dot(p,p);
        float aura=exp(-5.8*d);
        vec3 result=colour*aura*.092;
        if(bulb>.5){
          float core=exp(-125.*d);
          float gleam=exp(-48.*min(p.x,p.y)-5.*max(p.x,p.y));
          result=colour*(.27*aura+.39*exp(-25.*d)+.3*gleam);
          result+=mix(colour,vec3(1.,.96,.83),.66)*core*1.39;
        }
        gl_FragColor=vec4(result,bright);
      }
    `,
  })
  const lights = new THREE.Points(geometry,material)
  lights.renderOrder=-2
  return lights
}

export function placeLights(geometry,branches) {
  const positions=[], settings=[]
  function add(angle,radius,y,arrival,kind,size) {
    positions.push(radius*Math.cos(angle),y,radius*Math.sin(angle))
    const seed=(positions.length*.618033989)%1
    settings.push(Math.min(.95,arrival),seed,kind,size)
  }
  for(const {angle,length,tip,arrival} of branches) {
    add(angle,length*.81,tip+.13,arrival,0,.73+.31*length)
    add(angle,length*.96,tip+.052,arrival,1,.28+.07*length)
  }
  // Equal arc lengths along the widening spiral keep the top airy.
  for(let i=1;i<=52;i++){
    const t=(i/53)**.55
    add(angleAt(t),radiusAt(t),heightAt(t),t,2,i%4===0 ? .53 : .34)
  }
  for (const [name,values,size] of [['position',positions,3],['light',settings,4]]) {
    const attribute = geometry.getAttribute(name)
    if (!attribute) geometry.setAttribute(name,new THREE.Float32BufferAttribute(values,size))
    else {
      attribute.array.set(values)
      attribute.needsUpdate=true
    }
  }
  geometry.computeBoundingSphere()
}
