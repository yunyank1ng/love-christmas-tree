import * as THREE from 'three'

const colors = [0xffb568, 0xff6593, 0xff9c79, 0xf597c1, 0xffdf9e]
  .map(hex => new THREE.Color(hex).convertLinearToSRGB())

// Time, horizontal/vertical fraction of the view, size and color.
const sequence = [
  [0, -.26, .22, .18, 0], [.2, .27, .17, .21, 1], [.65, .11, .33, .1, 4],
  [1.1, -.36, .04, .12, 3], [1.38, .32, -.06, .17, 2], [1.89, -.23, .28, .19, 1],
  [2.25, .27, .29, .16, 4], [2.57, -.35, -.08, .12, 2], [3.14, .34, .08, .12, 3],
  [3.78, -.28, .16, .22, 0], [3.9, .24, .23, .2, 4], [4.05, -.1, .32, .12, 1],
]

function makeBursts() {
  const geometry = new THREE.BufferGeometry()
  const centers = [], velocities = [], tints = [], trails = []
  const direction = new THREE.Vector3()
  for (const [start, x, y, size, color] of sequence) {
    const z = Math.random() * .9
    const count = Math.round(670 * size)
    for (let i = 0; i < count; i++) {
      // A short inner flower and a larger, nearly spherical shell.
      direction.randomDirection().multiplyScalar(size * (i % 4 ? 1 : .48) * (.81 + .38 * Math.random()))
      const tint = i % 4 ? colors[color] : colors[4]
      const lifetime = 1.1 + Math.random() * .91
      const phase = Math.random()
      for (let sample = 0; sample <= 18; sample++) {
        velocities.push(...direction)
        centers.push(x, y, z, start)
        tints.push(...tint)
        trails.push(sample / 18, lifetime, phase)
      }
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(velocities, 3))
  geometry.setAttribute('origin', new THREE.Float32BufferAttribute(centers, 4))
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tints, 3))
  geometry.setAttribute('trail', new THREE.Float32BufferAttribute(trails, 3))
  return geometry
}

// Each sample follows the same curved path at a slightly different age.
// The clouds are in camera space to keep them on either side after orbiting.
const vertexShader = /* glsl */ `
  attribute vec4 origin;
  attribute vec3 trail, tint;
  uniform float time, pixelRatio, exposure;
  uniform bool gold;
  uniform vec2 extent;
  varying vec4 light;
  void main() {
    float age = time - origin.w;
    if (age < 0. || age > trail.y) {
      gl_Position = vec4(2., 2., 2., 1.);
      gl_PointSize = 1.;
      return;
    }
    float progress = age / trail.y;
    float t = age - trail.x * min(.5, age*.8);
    float scale = min(extent.x * 1.24, extent.y);
    vec3 motion = position * (1. - exp(-2.55*t));
    motion.y -= .066*t*t;
    vec2 center = origin.xy;
    // In portrait the anniversary card spans most of the width. Lift
    // alternating shells above the card and reflect the others below it.
    if (gold) {
      // Frame the heart and keep the upper band of sky free for the blessing.
      float portrait = 1. - smoothstep(.62, 1.35, extent.x / extent.y);
      center.x = sign(center.x) * mix(abs(center.x)*.8 + .055, .282 + .061*origin.z, portrait);
      center.y = mix(center.y*.63, .04 + center.y*.63, portrait);
      motion *= mix(.88, .69, portrait);
    } else if (extent.x < .79*extent.y) {
      center.y = mix(-.344, .337, step(.0, center.y));
      center.x *= .88;
    }
    vec3 p = vec3(center*extent, origin.z) + scale * motion;
    p.z -= extent.y * projectionMatrix[1][1] * .5;
    gl_Position = projectionMatrix * vec4(p, 1.);
    gl_Position.z = gl_Position.w * .9999;
    float flicker = .81 + .19 * sin(trail.z*370. + age*25.);
    float fade = 1. - smoothstep(.4, 1., progress);
    if (gold) {
      vec2 screen = gl_Position.xy/gl_Position.w;
      fade *= 1. - smoothstep(.44,.63,screen.y) * (1. - smoothstep(.35,.95,abs(screen.x)));
    }
    float head = 1. - step(.01, trail.x);
    float intensity = (.86 + head*.58) * (1. - trail.x*.88) * flicker;
    gl_PointSize = pixelRatio * (2.6 + 3.6*head + 1.9*trail.z) * (.43 + .57*fade);
    vec3 color = gold ? mix(vec3(1., .52, .1), vec3(1., .88, .52), trail.z) : tint;
    light = vec4(mix(color, vec3(1.), (gold ? .16 : .36)*head), fade * intensity * exposure);
  }
`

const fragmentShader = /* glsl */ `
  varying vec4 light;
  void main() {
    vec2 p = gl_PointCoord*2. - 1.;
    gl_FragColor = vec4(light.rgb, light.a * exp(-4.7 * dot(p,p)));
  }
`

export class Fireworks {
  constructor() {
    this.group = new THREE.Group()
    this.group.visible = false
    this.uniforms = {
      time: { value: 0 },
      gold: { value: false },
      exposure: { value: 1 },
      pixelRatio: { value: 1 },
      extent: { value: new THREE.Vector2() },
    }
    const lights = new THREE.Points(makeBursts(), new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader, fragmentShader,
      blending: THREE.AdditiveBlending, transparent: true,
      depthWrite: false,
    }))
    lights.frustumCulled = false
    lights.renderOrder = -5
    this.group.add(lights)
  }

  launch(time, gold = false) {
    this.start = time
    this.group.visible = true
    this.uniforms.gold.value = gold
    this.uniforms.time.value = 0
  }

  update(time, width, height, dpr, spread) {
    if (!this.group.visible) return
    this.uniforms.extent.value.set(width,height)
    this.uniforms.pixelRatio.value = dpr
    this.uniforms.exposure.value = 1 - .84*spread
    this.uniforms.time.value = time - this.start
    if (time - this.start > 6.1) this.group.visible = false
  }
}
