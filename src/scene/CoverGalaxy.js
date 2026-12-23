import * as THREE from 'three'
import { diskProjection } from './SkyMist.js'

// The opening uses the tree's existing point buffer. The original galaxy
// coordinates label the orbits and stay unchanged for the later gallery.
export function makeCoverMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 }, dpr: { value: 1 }, alpha: { value: 1 },
      gather: { value: 0 }, centerY: { value: 0 },
      extent: { value: new THREE.Vector2() },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 galaxy;
      attribute vec4 params;
      uniform float time, dpr, alpha, gather, centerY;
      uniform vec2 extent;
      varying vec4 tint;
      varying float kind;

      ${diskProjection}

      // Deterministic variation within each stream of stars.
      vec3 random3(vec3 p) {
        p = fract(p * vec3(.1031,.1030,.0973));
        p += dot(p,p.yxz+33.33);
        return fract((p.xxy+p.yxx)*p.zyx);
      }
      void main() {
        vec3 dice = random3(galaxy*78.31);
        vec3 choice = random3(galaxy.zxy*133.25);
        float seed = abs(params.w)-1.;
        float tall = 1.-smoothstep(.55,1.27,extent.x/extent.y);
        float breathing = sin(time*.67);
        float radius = .4 + 1.04*dice.x;
        // Two logarithmic arms. Split each into loose strands with different
        // vertical offsets. The halo, pinpoints and occasional bright glints
        // are samples from the same rotating volume.
        float arm = step(.5,dice.y)*3.14159;
        float thread = floor(choice.y*6.);
        float winding = log(radius)*4.6;
        float fuzz = .055+.81*seed*seed;
        float az = arm + winding + .43 + .105*(thread-2.5)
                 + .127*sin(5.*winding+thread*.83)
                 + (fract(dice.y*2.)+choice.x-1.)*fuzz;
        az += time*(.028+.012/radius);
        float haze = (choice.z + dice.z - 1.)*(.072+.45*seed*seed);
        haze += .026*cos(az*4.+thread*1.7+time*.12);
        float knot = sin(7.*winding+thread*.62+arm*.41);
        float size = radius*(1.+.014*breathing)+.023*knot+.048*(choice.z-.5);
        vec3 p = projectDisk(vec2(cos(az),sin(az))*size,haze,tall);
        vec4 origin = projectionMatrix*modelViewMatrix*vec4(p,1.);
        vec2 screen = origin.xy/origin.w;
        float light = smoothstep(.41,.83,radius)*(1.-smoothstep(1.14,1.44,radius));
        light *= skyWindow(screen,tall) * (.97+.18*knot);
        light *= (.92+.08*breathing)*alpha;
        // Stagger departure along the two arms. Bend around the caption,
        // then feed two tapering streams into the pen at the base of the tree.
        float u = 0.;
        if (gather > 0.) {
          float delay = .42*seed + .12*dice.x + .04*choice.y;
          u = smoothstep(delay,delay+.42,gather);
          float side = sign(p.x);
          vec3 outer = vec3(side*extent.x*(.47+.06*haze), p.y*.45-1.6, p.z);
          vec3 inner = vec3(side*(1.3+.72*seed), -3.8+.44*sin(thread), .6+sin(az)*size);
          float v = 1.-u;
          p = v*v*v*p + 3.*u*v*(outer*v+inner*u) + u*u*u*vec3(0.,-3.17,0.);
          light *= (1.-smoothstep(.73,1.,u));
        }
        vec4 eye = modelViewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*eye;
        if (light < .008 || any(greaterThan(abs(gl_Position.xy),vec2(1.08*gl_Position.w)))) {
          gl_Position = vec4(2.,2.,2.,1.);
          gl_PointSize = 1.;
          return;
        }
        float flicker = sin(time*(.73+choice.x*2.1)+151.*dice.z);
        vec3 rose = mix(vec3(.76,.34,.56),vec3(1.,.63,.67),choice.z);
        vec3 pearl = mix(vec3(1.,.59,.35),vec3(1.,.92,.73),choice.x);
        vec3 c = mix(rose,pearl,smoothstep(.40,.88,choice.y));
        float scale = clamp(16.8/-eye.z,.65,1.45);
        float pointSize = 1.08 + 2.02*pow(choice.x,4.);
        kind = 0.;
        if (dice.z < .0115) {
          kind = 1.;
          pointSize = mix(47.,23.,tall) * (.72+.77*choice.x);
          light *= (.055+.032*choice.y);
          c = mix(vec3(.40,.16,.54),vec3(1.,.43,.39),choice.y);
        } else if (dice.z > .99835) {
          kind = 2.;
          pointSize = (18.+34.*choice.x)*(1.-.26*tall);
          light *= .85+.37*flicker;
          c = mix(pearl,vec3(1.,.97,.90),.46);
        } else {
          light *= (.29+.62*choice.x)*(.78+.22*flicker);
        }
        if (kind==0.) light *= 1.+3.6*smoothstep(.18,.82,u);
        c = mix(c,vec3(1.,.76,.52),u);
        gl_PointSize = max(1.,pointSize*scale*dpr);
        tint = vec4(c,light);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec4 tint;
      varying float kind;
      void main(){
        vec2 p = abs(gl_PointCoord*2.-1.);
        float r = dot(p,p);
        float falloff = exp((kind>.5 ? -5.4 : -3.7)*r);
        if (kind>1.5) {
          float spikes = exp(-58.*min(p.x,p.y)-3.6*max(p.x,p.y));
          falloff = exp(-174.*r) + .17*exp(-12.*r) + 1.24*spikes;
        }
        gl_FragColor = vec4(tint.rgb,tint.a*falloff);
      }
    `,
  })
}
