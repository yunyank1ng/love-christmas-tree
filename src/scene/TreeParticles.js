import * as THREE from 'three'
import { makeVeil } from './SkyMist.js'
import { makeCoverMaterial } from './CoverGalaxy.js'
import { makeTreeLights, placeLights } from './TreeLights.js'
import { TreeDraw, DRAW_SECONDS, angleAt, radiusAt, heightAt, canopyFloor } from './TreeDraw.js'

const TAU = Math.PI * 2
const random = Math.random
const jitter = () => random() + random() + random() - 1.5
const rings = [2.26, 2.56, 2.62, 3.01]
// Branch indices per whorl, staggered between the photo hooks and the helix.
const crystalBranches = [[1], [0, 5], [3, 8], [2, 7, 11], [0, 5, 11], [1, 6, 11], [2, 6, 10, 15], [1, 9, 15, 19]]

// Shadow, needles, frost, ribbon, highlights. The additive shaders work in display RGB.
const palettes = [
  [0x853957, 0xf37d98, 0xffbdbe, 0xffc477, 0xfff3d9],
  [0x2353ba, 0x389eff, 0x70ffea, 0x84eaff, 0xf1ffff],
  [0x006351, 0x08b784, 0x97f5a1, 0xffaf26, 0xffed98],
  [0x4d32a5, 0xa362ff, 0xf5a4ff, 0xff7dc7, 0xffdfef],
].map(row => row.map(hex => new THREE.Color(hex).convertLinearToSRGB()))

// Find the nearest turn of the pen at a branch tip's azimuth. Adjacent
// sprays light in succession around each whorl, not as horizontal slices.
function passAt(angle, y) {
  const t = (heightAt(0)-y)/(heightAt(0)-canopyFloor)
  const delta = angle-angleAt(t)
  const turn = Math.atan2(Math.sin(delta),Math.cos(delta))/(angleAt(1)-angleAt(0))
  return THREE.MathUtils.clamp(t + turn*.78, .04, .946)
}

function makeDust(mobile, crystals, lights) {
  const anchors = []
  const tree = [], galaxy = [], params = [], motion = [], paint = []
  const tips = crystals.getAttribute('position')
  const glints = crystals.getAttribute('arrival')
  let tipIndex = 0
  const density = mobile ? 0.43 : 1
  // Positive values identify a flowing strand. Negative values offset the
  // expanding rings. Both share the boughs' galaxy positions and draw call.
  function add(angle, r, y, size, tone, alpha, glint = false, flow = 0, at = .94, span = .06) {
    tree.push(Math.cos(angle) * r, y, Math.sin(angle) * r)
    const radius = 0.2 + Math.pow(random(), 0.66) * 7.1
    const azimuth = Math.floor(random() * 3) * TAU / 3 + Math.log(radius + 0.1) * 3 + jitter() * 0.63
    const x = Math.cos(azimuth) * radius, z = Math.sin(azimuth) * radius
    galaxy.push(x, z * 0.31 + x * 0.28 + jitter() * (0.46 + radius * 0.33), z * 0.71)
    params.push(size, tone, alpha, glint ? -1 - random() : 1 + random())
    motion.push(flow)
    paint.push(Math.min(at,1-span),span)
  }

  // Eight whorls of uneven, outward-curving boughs. Paired sprays grow along each spine.
  for (let layer = 1; layer <= 8; layer++) {
    const t = layer / 8
    const branches = 5 + layer * 2
    for (let b = 0; b < branches; b++) {
      const a = TAU * b / branches + 1.92 * layer + jitter() * 0.11
      const length = 2.24 * t ** 0.92 * (1 + jitter() * 0.10)
      const tip = 3.02 + (canopyFloor - 3.02) * t + jitter() * (0.065 + t * 0.10)
      const bend = jitter() * 0.21
      const hue = jitter() * 0.31
      const arrival = passAt(a+bend,tip)
      anchors.push({angle:a+bend,length,tip,arrival})
      if (crystalBranches[layer-1].includes(b)) {
        const r = length + .035
        glints.setX(tipIndex,arrival)
        tips.setXYZ(tipIndex++, Math.cos(a+bend)*r, tip+.035, Math.sin(a+bend)*r)
      }
      for (let i = 0; i < 369 * density; i++) {
        // Tapered pairs of needles delineate each bough at the outer silhouette.
        const u = random() ** 0.58
        const v = jitter()
        const width = Math.sin(Math.PI * u) ** 0.68
        const spray = Math.abs(v) * width
        const r = length * (u + spray * 0.135 + jitter() * 0.044)
        const theta = a + u * bend + v * width * 3.85 / branches
        const y = tip + (0.71 + 0.83 * t) * (1 - u) ** 1.46 +
          (0.13 + 0.12 * t) * (jitter() * .78 - spray * .79) + .078 * u ** 7
        const light = (0.36 + 0.69 * u * u) * (0.72 + 0.5 * t)
        const tone = Math.max(0, 0.11 + 1.34 * u + hue + jitter() * 0.68)
        const p = random()
        const at = Math.max(.002, arrival - .066*(1-u) + v*.019)
        if (p < .004) add(theta, r, y, 14 + random() * 16, random() < .4 ? 2 : 4, light, true, 0, at)
        else add(theta, r, y, 1.38 + random() ** 2 * 2.38,
          p > .87 ? 3 + random() : tone, light * (.72 + random() * .55), false, 0, at)
      }
    }
  }

  placeLights(lights.geometry,anchors)
  tips.needsUpdate = true
  glints.needsUpdate = true
  crystals.computeBoundingSphere()

  // Two crossing filaments in a loose helix of champagne dust.
  for (let i = 0; i < 10300 * density; i++) {
    const t = random() ** 0.68
    const a = angleAt(t)
    const strand = (i % 2 ? 1 : -1) * Math.cos(a * 1.85)
    const fuzz = random() ** 3 * 0.25 + 0.013
    const r = radiusAt(t) + (0.04 * strand + fuzz * jitter()) * t
    const y = heightAt(t) + (0.052 * strand + fuzz * jitter()) * (0.36 + 0.64 * t)
    const size = 0.86 + 0.28 * t
    if (i % 89 === 0) add(a, r, y, size * (15 + 16 * random()), 3.8, 1.1, true, 0, t, .012)
    else add(a, r, y, size * (1.05 + random() ** 2 * 1.79), 3 + random(), random() * .5 + .36, false, 0, t, .012)
  }

  for (let i = 0; i < 3400 * density; i++) {
    const t = random()
    const r = 0.28 + t * 2.26 + random() ** 3 * 1.7
    add(random() * TAU, r, 3.3 + (canopyFloor - 3.3) * t + jitter() * 0.53,
      1.22 + 2.15 * random() ** 2, random() * 3.4 + 0.6, 0.26 + random() * 0.71, false, 0, t, .09)
  }

  // Slender, irregular bundles instead of an opaque central cylinder.
  const strands = 21
  const leafTone = () => .55 + random() * 1.15
  for (let strand = 1; strand <= strands; strand++) {
    const a = strand * TAU / strands
    const r = .058 + .108 * random()
    const count = Math.ceil(150 * density)
    for (let i = 0; i < count; i++) {
      const t = (i + random()) / count
      const scatter = i % 6 ? .013 : .068
      add(a + .07 * jitter(), r + scatter * jitter(), -3.22 + 4.12 * t,
        1.55 + 1.76 * random() ** 2, leafTone(),
        .45 + .48 * random(), false, strand)
    }
  }
  // A few fallen embers trace the foot where the strands open into the base.
  for (let i = 0; i < 390 * density; i++) {
    add(random() * TAU, .34 + jitter() * .13, -3.18 + jitter() * .029,
      1.6 + random() * 1.85, leafTone(), .44 + random() * .54)
  }

  // Fine ripples floating under the tree.
  for (let i = 0; i < 4300 * density; i++) {
    const a = random() * TAU
    const ring = i % 4
    const r = rings[ring] + jitter() * (0.014 + random() ** 4 * 0.39)
    add(a, r, -3.17 + jitter() * 0.046, 1.23 + random() ** 2 * 2.12,
      ring === 1 ? 3.55 : 1.58, (0.22 + 0.65 * random()) * (ring === 3 ? 0.52 : 1),
      false, 0, .908 + ring*.012 + a/TAU*.023, .032)
  }
  // Two incomplete halos drift out of the last fixed ring in antiphase.
  for (let i = 0; i < 1560 * density; i++) {
    const a = random() * TAU
    const width = .035 + .31 * random() ** 3
    add(a, 3.06 + jitter() * width, -3.17 + jitter() * width * .44,
      1.54 + random() ** 3 * 2.24, i % 3 ? 2.1 : 3.65,
      (.27 + random() * .49) * (.74 + .26 * Math.cos(a * 7)), false, -1 - i % 2)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(tree, 3))
  geometry.setAttribute('galaxy', new THREE.Float32BufferAttribute(galaxy, 3))
  geometry.setAttribute('params', new THREE.Float32BufferAttribute(params, 4))
  geometry.setAttribute('motion', new THREE.Float32BufferAttribute(motion, 1))
  geometry.setAttribute('paint', new THREE.Float32BufferAttribute(paint, 2))
  return geometry
}

const vertexShader = /* glsl */ `
  attribute vec3 galaxy;
  attribute vec4 params;
  attribute float motion;
  attribute vec2 paint;
  uniform float time, stroke, spread, resolution, dpr, compensate;
  uniform vec3 palette[5];
  varying vec4 tint;
  varying float flare, strand;
  void main() {
    float seed = abs(params.w) - 1.;
    float morph = spread;
    strand = step(.5,motion)*(1.-morph);
    float spin = -spread * spread * (2.54 + 1.4*seed);
    vec3 anchor = position;
    float visibility = 1.;
    if (motion > 0.) {
      // Each strand flows upward at its own speed. The root fans out and the
      // upper filaments taper away behind the crown, hiding their loop point.
      float phase = motion * 2.4;
      float t = fract((position.y + 3.22) / 4.12 + time * (.043 + .012 * sin(phase)));
      float angle = 2.6*t + .51*sin(8.*t + phase) + .15*sin(11.*t + phase - .58*time);
      anchor.xz = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * position.xz;
      anchor.xz *= 1. - .72*t + 1.65*exp(-29.*t);
      anchor.y = -3.22 + 4.12*t;
      float pulse = .87 + .25*cos(29.*t + phase - time*1.8);
      visibility = pulse * smoothstep(0.,.009,t) * (1. - smoothstep(.18,.98,t));
      visibility *= 1. - .69*smoothstep(.18,.48,t);
    } else if (motion < 0.) {
      float wave = fract(time*.058 + motion*.5 + (seed-.5)*.033);
      float distanceOut = compensate > 1. ? 1.04 : 2.52;
      float drift = time*(motion < -1.5 ? -.084 : .041);
      anchor.xz = mat2(cos(drift), sin(drift), -sin(drift), cos(drift)) * position.xz;
      anchor.xz *= 1. + wave*distanceOut/3.06;
      visibility = smoothstep(0.,.15,wave) * (1. - smoothstep(.56,1.,wave));
      if (compensate > 1.) visibility *= .64;
    }
    float light = 1.;
    if (stroke < 1.) {
      // Follow the actual moving height of the trunk filaments. The
      // ribbon has a much shorter ignition window than the sprays.
      float at = motion>0. ? clamp((3.07-anchor.y)/6.38,.34,.94) : paint.x;
      light = smoothstep(at, at+paint.y, stroke);
      if (light<=0.) {
        gl_Position=vec4(2.,2.,2.,1.);
        gl_PointSize=1.;
        return;
      }
      float drift = (1.-light)*paint.y;
      anchor += drift*vec3(galaxy.x*.54,seed*4.-1.,galaxy.z*.54);
    }
    vec3 p = mix(anchor, galaxy, morph);
    p.xz = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * p.xz;
    float shimmer = sin(seed*142. + time*(1.35 + seed*2.8));
    p.y += (.004 + .08*morph)*shimmer;
    vec4 view = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * view;
    float scale = resolution * projectionMatrix[1][1] / max(1., -view.z) * .005;
    float size = params.x * scale * compensate;
    float minSize = max(1.23, dpr*.88);
    flare = step(params.w, 0.);
    // Keep even the closest needles pin-sharp. Only diffraction spikes span more pixels.
    gl_PointSize = clamp(size, minSize, dpr * mix(3.15, 34., flare));
    gl_PointSize *= 1.+1.22*strand;

    // Attenuate the back of the tree, including the obscured parts of the ribbon.
    float z = (mat3(modelViewMatrix) * vec3(p.x, 0., p.z)).z;
    float front = mix(.31, 1., smoothstep(-.4, .32, z));
    float tone = clamp(params.y, 0., 3.999);
    int index = int(tone);
    vec3 rgb = mix(palette[index], palette[index+1], fract(tone));
    float alpha = params.z * mix(front, .55, morph);
    alpha *= 1.+strand*.72;
    alpha *= mix(visibility, 1., morph);
    alpha *= mix(.86 + .14*shimmer, .72 + .46*shimmer, flare);
    alpha *= light * min(1., size/minSize);
    rgb = mix(rgb, palette[4], .6*(1.-light));
    tint = vec4(rgb, alpha);
  }
`

const fragmentShader = /* glsl */ `
  varying vec4 tint;
  varying float flare, strand;
  void main() {
    vec2 p = abs(gl_PointCoord * 2. - 1.);
    float r = dot(p,p);
    // Leave a needle-sharp center and an antialiased subpixel fringe.
    float k = mix(1. - smoothstep(.07, .77, r), exp(-9.5*r), .32);
    // A slim vertical trace joins neighbouring embers while keeping the
    // individual threads translucent. It disappears as they disperse.
    if (strand > 0.) {
      float line = exp(-14.*p.x*p.x-2.8*p.y*p.y);
      k = mix(k, line + .28*exp(-5.*r), strand);
    }
    if (flare > .5) {
      float rays = exp(-31.*min(p.x,p.y)) * (1. - max(p.x,p.y));
      k = rays + exp(-66.*r);
    }
    gl_FragColor = vec4(tint.rgb, k*tint.a);
  }
`

// A narrow billboard strip follows the helix between bright dust particles.
// The filament and the ripples share one draw call.
function makeFilaments(uniforms) {
  const positions = [], tangents = [], params = [], indices = []
  function strip(count, sample, ring) {
    const base = positions.length / 3
    for (let i = 0; i <= count; i++) {
      const t = i / count
      const p = sample(t)
      const tangent = sample(t + .0001).sub(p).normalize()
      for (const side of [-1, 1]) {
        positions.push(...p)
        tangents.push(...tangent)
        params.push(t, side, ring)
      }
      if (i === count) break
      const j = base + i * 2
      indices.push(j, j+1, j+2, j+1, j+2, j+3)
    }
  }
  const polar = (a, r, y) => new THREE.Vector3(Math.cos(a)*r, y, Math.sin(a)*r)
  strip(660, t => polar(angleAt(t), radiusAt(t), heightAt(t)), 0)
  rings.forEach((r, i) => strip(240, t => polar(TAU*t, r, -3.17), i+1))
  const geometry = new THREE.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('direction', new THREE.Float32BufferAttribute(tangents, 3))
  geometry.setAttribute('params', new THREE.Float32BufferAttribute(params, 3))
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 direction, params;
      varying vec4 coord;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vec2 tangent = (mat3(modelViewMatrix) * direction).xy;
        vec2 normal = normalize(vec2(-tangent.y, tangent.x));
        float width = params.z > .5 ? .055 : .081;
        p.xy += normal * params.y * width;
        gl_Position = projectionMatrix * p;
        float depth = (mat3(modelViewMatrix) * vec3(position.x, 0., position.z)).z;
        coord = vec4(params, depth);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time, stroke, spread;
      uniform vec3 palette[5];
      varying vec4 coord;
      void main() {
        float t = coord.x, y = coord.y, ring = coord.z;
        float front = smoothstep(-.1, .26, coord.w);
        float intensity = .13 + front*.77;
        float pulse = .5 + .5*cos(31.4*t - 3.3*time);
        float along = smoothstep(t-.006, t, stroke);
        vec3 rgb = mix(palette[3], palette[4], exp(-38.*y*y));
        // A pixel-wide transition keeps the thin core continuous on small screens.
        float edge = max(.012, fwidth(y)*.56);
        float alpha = 1. - smoothstep(.076-edge, .076+edge, abs(y));
        alpha += .19 * exp(-8.*y*y);
        if (ring < .5) {
          float silk = y - .48*sin(49.*t + time*.6);
          alpha += .33*exp(-210.*silk*silk);
          intensity *= (.73 + pulse*.44) * (1. - smoothstep(.96, 1., t));
        } else {
          rgb = abs(ring-2.) < .5 ? palette[3] : palette[1];
          intensity = (.12 + .49*exp(-1.4*abs(ring-2.))) * (.66 + .34*front);
          intensity *= .78 + .22*sin(18.85*t - 1.7*time + ring);
          float start = .908 + (ring-1.)*.012 + t*.023;
          along = smoothstep(start, start+.032, stroke);
        }
        gl_FragColor = vec4(rgb, intensity*alpha*along*(1.-smoothstep(0., .38, spread)));
      }
    `,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.renderOrder = -1
  return mesh
}

// Tiny glass beads hanging from the ribbon, with a pearl-like rim and pin light.
function makeBeads(uniforms) {
  const positions = []
  for (const t of [.165, .31, .42, .508, .588, .685, .773, .824, .89, .953]) {
    positions.push(radiusAt(t)*Math.cos(angleAt(t)), heightAt(t), radiusAt(t)*Math.sin(angleAt(t)))
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  const beads = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float stroke, spread, time, resolution;
      uniform vec3 palette[5];
      varying vec4 tint;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        float front = (mat3(modelViewMatrix) * vec3(position.x, 0., position.z)).z;
        float start = (3.07-position.y)/5.42;
        float show = smoothstep(start,start+.04,stroke) * (1. - smoothstep(.0, .21, spread));
        float size = .31 + .045*sin(position.y*5.);
        p.y -= .5 * size;
        p.x += .012*sin(position.y*8. + 2.1*time);
        gl_PointSize = resolution * projectionMatrix[1][1] * size * .5 / max(1., -p.z);
        gl_Position = projectionMatrix * p;
        vec3 color = mix(palette[1], palette[3], step(0., sin(position.y*8.)));
        tint = vec4(color, show*smoothstep(-.22, .15, front));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec4 tint;
      void main() {
        vec2 p = (gl_PointCoord - vec2(.5, .69)) * 4.;
        float radius = length(p);
        vec2 spot = p + vec2(.32, .44);
        float thread = (1. - smoothstep(.02, .1, abs(p.x))) * step(p.y, -.95);
        float reflectance = exp(-9.*dot(spot,spot)) + .7*smoothstep(.61,.98,radius);
        vec3 color = mix(tint.rgb*.48, vec3(1., .97, .84), reflectance);
        float opacity = max(thread*.91, 1. - smoothstep(.85, 1., radius));
        gl_FragColor = vec4(color, opacity*tint.a);
      }
    `,
  }))
  beads.renderOrder = -1
  return beads
}

// Alternate tiny ice stars and dewdrops on the actual branch tips in one draw.
function makeCrystals(uniforms) {
  const geometry = new THREE.BufferGeometry()
  const count = crystalBranches.flat().length
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(count * 3, 3))
  geometry.setAttribute('arrival', new THREE.Float32BufferAttribute(count, 1))
  return new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float arrival;
      uniform float stroke, spread, resolution, dpr;
      uniform vec3 palette[5];
      varying vec4 tint;
      varying vec2 rotation;
      varying float dew, aa;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * view;
        float id = float(gl_VertexID);
        dew = mod(id, 2.);
        rotation = vec2(cos(id*1.37), sin(id*1.37));
        float depth = (mat3(modelViewMatrix) * vec3(position.x, 0., position.z)).z;
        float reveal = smoothstep(arrival, arrival+.052, stroke) * (1.-smoothstep(0., .25, spread));
        float diameter = mix(.235, .155, dew);
        float size = diameter * resolution * projectionMatrix[1][1] * .5 / max(1., -view.z);
        gl_PointSize = clamp(size, 10.*dpr, 32.*dpr);
        aa = 1.18 / gl_PointSize;
        vec3 pearl = mix(palette[2], palette[4], .68);
        tint = vec4(mix(pearl, vec3(.85,.95,1.), .27), reveal*smoothstep(-.36,.22,depth));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec4 tint;
      varying vec2 rotation;
      varying float dew, aa;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float r = length(p);
        float light = .17 * exp(-4.*r*r);
        if (dew > .5) {
          float rim = 1. - smoothstep(.32-aa, .32+aa, r);
          vec2 spark = p + vec2(.10,.12);
          light += rim * (.43 + .46*smoothstep(.17,.33,r)) + exp(-58.*dot(spark,spark));
        } else {
          // Fold eight arms onto a single axis, then carve a fork on each side.
          vec2 q = abs(mat2(rotation, -rotation.y, rotation.x) * p);
          q = vec2(max(q.x,q.y), min(q.x,q.y));
          if (q.y > .414214*q.x) q = vec2(q.x+q.y, q.x-q.y)*.707107;
          vec2 twig = q - vec2(.38,0.);
          vec2 dir = vec2(.8,.6);
          float fork = length(twig - dir*clamp(dot(twig,dir),0.,.27));
          float arm = length(vec2(max(q.x-.81,0.),q.y));
          light += .82*(1.-smoothstep(.045-aa,.045+aa,min(arm,fork)));
          light += .49*exp(-44.*r*r);
        }
        gl_FragColor = vec4(tint.rgb, tint.a*light);
      }
    `,
  }))
}

// Ten cut faces share one tip. Local barycentric coordinates give the gold
// edge a one-pixel bevel even when the camera is far from the tree.
function makeStar(uniforms) {
  const vertices = [], corners = []
  function point(i) {
    const r = i%2 ? .164 : .364
    return [Math.sin(i*Math.PI/5)*r,Math.cos(i*Math.PI/5)*r,0]
  }
  for (let i=0; i<10; i++) {
    vertices.push(0,0,.136,...point(i+1),...point(i))
    corners.push(1,0,0, 0,1,0, 0,0,1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('corner', new THREE.Float32BufferAttribute(corners,3))
  geometry.computeVertexNormals()
  const star = new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 corner;
      varying vec3 coords, face;
      void main(){
        coords=corner;
        face=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time, ignition;
      uniform vec3 palette[5];
      varying vec3 coords, face;
      void main(){
        float glint=dot(normalize(face),normalize(vec3(-.34+.19*sin(.86*time),.36,1.)));
        float edge=min(coords.x,min(coords.y,coords.z));
        float rim=1.-smoothstep(.0,max(.001,.84*fwidth(edge)),edge);
        vec3 honey=mix(vec3(.96,.52,.145),palette[3],.29);
        vec3 champagne=mix(palette[4],vec3(1.,.94,.74),.62);
        vec3 colour=mix(honey,champagne,smoothstep(.22,.87,glint));
        colour+=vec3(1.,.75,.48)*pow(max(0.,glint),19.);
        colour=mix(colour,vec3(1.,.99,.93),.9*pow(coords.x,2.)+.39*rim);
        colour+=.72*exp(-9.*max(0.,ignition-.11));
        gl_FragColor=vec4(colour,1.);
      }
    `,
  }))
  star.position.y = 3.35
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.6,3.6),new THREE.ShaderMaterial({
    uniforms, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false,
    vertexShader: /* glsl */ `
      varying vec2 p;
      void main() {
        p = 2.*uv - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 p;
      uniform float time, ignition, posted;
      uniform vec3 palette[5];
      // An echo of the two paths on the cover. The paths live behind the
      // solid gem, so satellites really disappear as they pass the centre.
      float orbit(vec2 point,vec2 radii,float tilt,float phase){
        vec2 q=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*point;
        float d=length(q/radii);
        float edge=abs(d-1.)/max(.004,fwidth(d));
        float thread=.44*(1.-smoothstep(.18,.82,edge));
        vec2 b=abs(q-radii*vec2(cos(phase),sin(phase)));
        float lamp=exp(-370.*dot(b,b));
        float spark=exp(-170.*min(b.x,b.y)-23.*max(b.x,b.y));
        return thread+.56*lamp+.98*spark+1.12*exp(-4200.*dot(b,b));
      }
      void main() {
        float age = max(0.,ignition-.11);
        float pulse = 1. + .12*sin(time*2.3) + .91*exp(-4.*age);
        float r = length(p);
        float ray = pow(abs(cos(8.*atan(p.y,p.x)+.84*sin(time*.52))),28.);
        float halo = .69*exp(-5.*r) + .85*exp(-128.*r*r);
        float flare = exp(-145.*min(abs(p.x),abs(p.y))) * 1.2;
        // A single ripple when the pen reaches the tip.
        float ring = r - .14 - .8*(1.-exp(-4.*age));
        float ripple = exp(-850.*ring*ring)*.22*exp(-4.7*age);
        float light = halo + .235*ray*exp(-3.*r) + flare*exp(-1.69*r) + ripple;
        vec3 hue = mix(vec3(1.,.58,.22),palette[3],.38);
        vec3 colour=hue*pulse*light*(1.-smoothstep(.74,1.,r));
        if (time>posted) {
          float bloom=smoothstep(0.,1.34,time-posted);
          vec2 q=p*(1.35-.35*bloom);
          float a=orbit(q,vec2(.491,.151),.37,.72*time);
          float b=orbit(q,vec2(.393,.129),-.43,3.14-.87*time);
          colour+=bloom*(a*vec3(1.,.81,.5)+b*vec3(1.,.51,.47));
        }
        gl_FragColor = vec4(colour,1.);
      }
    `,
  }))
  glow.position.z = -.015
  glow.raycast = () => {}
  star.add(glow)
  return star
}

export class TreeParticles {
  constructor(mobile) {
    this.mobile = mobile
    this.group = new THREE.Group()
    this.uniforms = {
      posted: { value: 1e10 },
      ignition: { value: -1 }, time: { value: 0 }, stroke: { value: 0 }, spread: { value: 0 },
      resolution: { value: 0 }, dpr: { value: 1 },
      compensate: { value: mobile ? 1.45 : 1 },
      palette: { value: palettes[0].map(c => c.clone()) },
    }
    this.star = makeStar(this.uniforms)
    this.setTheme(0)
    this.drawing = new TreeDraw(this.uniforms)
    this.crystals = makeCrystals(this.uniforms)
    this.lights = makeTreeLights(this.uniforms)
    this.dust = new THREE.Points(makeDust(mobile, this.crystals.geometry, this.lights), new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader, fragmentShader,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    this.dust.frustumCulled = false
    this.dust.renderOrder = -1
    this.treeMaterial = this.dust.material
    this.coverMaterial = makeCoverMaterial()
    this.veil = makeVeil(this.coverMaterial.uniforms)
    this.group.add(this.veil)
    this.filaments = makeFilaments(this.uniforms)
    this.filaments.add(makeBeads(this.uniforms), this.crystals, this.lights)
    this.group.add(this.dust, this.star, this.filaments, this.drawing.group)
  }

  setTheme(index) {
    this.target = palettes[index] || palettes[0]
  }

  showGalaxy(time, pixelRatio, width, height, opacity, gather, centerY) {
    this.filaments.visible = this.star.visible = false
    this.drawing.gather(gather)
    this.veil.visible = gather<.58 && opacity>.015
    this.dust.visible = true
    this.dust.material = this.coverMaterial
    const u = this.coverMaterial.uniforms
    u.time.value = time
    u.dpr.value = pixelRatio
    u.extent.value.set(width, height)
    u.alpha.value = opacity
    u.gather.value = gather
    u.centerY.value = centerY
  }

  setMobile(mobile) {
    if (this.mobile === mobile) return
    this.mobile = mobile
    this.dust.geometry.dispose()
    this.dust.geometry = makeDust(mobile, this.crystals.geometry, this.lights)
    this.uniforms.compensate.value = mobile ? 1.45 : 1
  }

  update(time, elapsed, spread, pixelRatio, height, camera) {
    this.drawing.update(elapsed)
    this.veil.visible = false
    const {stroke,star} = this.drawing
    this.dust.material = this.treeMaterial
    this.dust.visible = stroke>0
    const uniforms = this.uniforms
    const blend = 1 - Math.exp(-7 * Math.max(0, time - uniforms.time.value))
    uniforms.palette.value.forEach((c, i) => c.lerp(this.target[i], blend))
    uniforms.time.value = time
    uniforms.stroke.value = stroke
    uniforms.ignition.value = (elapsed-DRAW_SECONDS+.15)/1.34
    uniforms.spread.value = spread
    uniforms.dpr.value = pixelRatio
    uniforms.resolution.value = pixelRatio * height
    this.filaments.visible = stroke > 0 && spread < .38
    const reveal = star * (1 - THREE.MathUtils.smoothstep(spread, 0, .56))
    this.star.visible = reveal > .001
    this.star.scale.setScalar(reveal)
    this.star.quaternion.copy(this.group.quaternion).invert()
    if (camera) this.star.quaternion.multiply(camera.quaternion)
    this.star.rotateY(Math.sin(time * 1.14) * .25)
  }
}
