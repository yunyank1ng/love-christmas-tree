function ease(t, start, end) {
  const u = Math.max(0,Math.min(1,(t-start)/(end-start)))
  return u*u*(3-2*u)
}

// The emblem and the two trails share the same moving centre.
const travel = t => ease(t,0,.43)

// The two companions of the cover star fly to opposite corners of #01.
// Keep their trails behind the picture and the canvas completely clear elsewhere.
function orbit(point, t, side, box) {
  const { cx, cy, dx, dy, reach, startY } = box
  const turn = ease(t,.08,.56)
  const land = ease(t,.50,.91)
  const angle = Math.PI+.25 - 3.52*turn
  const tilt = -.39 + .11*Math.sin(angle) + .22*turn
  const depth = Math.sin(angle)*side
  const radius = reach * ease(t,.045,.56) / (1-.14*depth)
  const x = side*Math.cos(angle)*radius
  const y = depth*radius*.43
  point.x = cx + (x*Math.cos(tilt)-y*Math.sin(tilt))*(1-land)
    + side*(dx*land + .044*reach*Math.sin(Math.PI*land))
  point.y = startY + (cy-startY)*travel(t)
    + (x*Math.sin(tilt)+y*Math.cos(tilt))*(1-land) - side*dy*land
  point.depth = 1+.13*depth
}

// Cache the warm halo and four-point glint. Only a few tiny sprites need
// gradients, even at high device pixel ratios.
function glint(color) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.translate(128,128)
  const halo = ctx.createRadialGradient(0,0,0,0,0,128)
  halo.addColorStop(0,'#fffff3')
  halo.addColorStop(.052,color+'ed')
  halo.addColorStop(.19,color+'55')
  halo.addColorStop(.48,color+'1b')
  halo.addColorStop(1,color+'00')
  ctx.fillStyle = halo
  ctx.fillRect(-128,-128,256,256)
  ctx.fillStyle = '#fff6e4'
  ctx.beginPath()
  ctx.moveTo(0,-56)
  for (let i=0; i<4; i++) {
    ctx.bezierCurveTo(2,-5,4,-2,56,0)
    ctx.rotate(Math.PI/2)
  }
  ctx.fill()
  return canvas
}

// Dust and ribbons follow the same curve at different times. Sample it
// once per layout so the cost of trigonometry doesn't scale with the dust.
const steps = 512
function orbitPath(box, side) {
  const path = new Float32Array((steps+1)*3)
  const point = {}
  for (let i=0; i<=steps; i++) {
    orbit(point,i/steps,side,box)
    path[3*i] = point.x
    path[3*i+1] = point.y
    path[3*i+2] = point.depth
  }
  return path
}

function sample(point, path, t) {
  const at = t*steps
  const i = Math.min(steps-1,Math.floor(at))
  const f = at-i, j = i*3
  point.x = path[j]*(1-f) + path[j+3]*f
  point.y = path[j+1]*(1-f) + path[j+4]*f
  point.depth = path[j+2]*(1-f) + path[j+5]*f
}

function scatter(count) {
  return Array.from({length:count},(_,i) => {
    const age = Math.random()**1.4
    const spread = 4+98*age**1.35
    return {
      side: i%2 ? 1 : -1,
      delay: age*.45,
      opacity: (1-age)**1.6,
      x: (Math.random()+Math.random()-1)*spread,
      y: (Math.random()+Math.random()-1)*spread,
      size: .6+Math.random()**4*1.8,
    }
  })
}

// Re-evaluate the orbit at earlier instants, instead of joining the last
// few animation frames. The line keeps its curvature at any frame rate.
function ribbon(ctx, t, side, box, scale) {
  const strength = ease(t,.17,.36)*(1-ease(t,.75,.93))
  if (!strength) return
  const head = {}, point = {}
  const path = box.paths[side]
  sample(head,path,t)
  const start = Math.max(.095,t-.164)
  sample(point,path,start)
  const gradient = ctx.createLinearGradient(point.x,point.y,head.x,head.y)
  const color = side>0 ? '#ffda9e' : '#ffb8ab'
  gradient.addColorStop(0,color+'00')
  gradient.addColorStop(.53,color+'66')
  gradient.addColorStop(1,'#ffefcd')
  ctx.beginPath()
  ctx.moveTo(point.x,point.y)
  for (let i=1; i<=36; i++) {
    sample(point,path,start+(t-start)*i/36)
    ctx.lineTo(point.x,point.y)
  }
  ctx.strokeStyle = gradient
  ctx.globalAlpha = .10*strength
  ctx.lineWidth = 3+4*scale
  ctx.stroke()
  ctx.globalAlpha = .78*strength
  ctx.lineWidth = .53+.63*scale
  ctx.stroke()
}

function trails(ctx, t, box, dust, stars) {
  const point = {}
  const size = Math.min(1,box.reach/305)
  const fade = 1-ease(t,.76,.99)
  ctx.globalCompositeOperation = 'lighter'
  for (const side of [-1,1]) ribbon(ctx,t,side,box,size)
  for (const p of dust) {
    const birth = t - p.delay
    if (birth < .10 || birth > .89) continue
    sample(point,box.paths[p.side],birth)
    const x = point.x + p.x*size
    const y = point.y + p.y*size
    const r = p.size * point.depth
    ctx.globalAlpha = p.opacity * ease(birth,.10,.35) * fade
    ctx.fillStyle = p.side === 1 ? '#ffdb9e' : '#ffada1'
    ctx.fillRect(x,y,r,r)
    if (p.size>2.18) ctx.drawImage(stars[p.side],x-r*4,y-r*4,r*8,r*8)
  }
  for (const side of [-1,1]) {
    sample(point,box.paths[side],t)
    const landing = ease(t,.82,.89)*(1-ease(t,.89,.98))
    const r = (23+43*size)*point.depth*(1-.56*ease(t,.72,.96)+.36*landing)
    ctx.globalAlpha = ease(t,.09,.26)*(1-ease(t,.90,1))
    ctx.drawImage(stars[side],point.x-r,point.y-r,2*r,2*r)
  }
}

export class FrostReveal {
  seconds = 5.6

  constructor(cover) {
    this.cover = cover
  }

  play(story) {
    const cover = this.cover
    const mark = cover.querySelector('.binary-star')
    const stage = story.querySelector('.story-stage')
    const page = story.querySelector('.story-page')
    const frame = page.querySelector('.story-frame')
    const canvas = document.createElement('canvas')
    canvas.id = 'frost-reveal'
    canvas.setAttribute('aria-hidden','true')
    document.body.append(canvas)
    const ctx = canvas.getContext('2d')
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const dust = scatter(innerWidth < 700 ? 940 : 1760)
    const stars = {1:glint('#ffc286'), '-1':glint('#ff958b')}
    const chrome = [...story.querySelectorAll('.story-head,.story-foot,.story-badge,figcaption')]
    page.style.animation = 'none'
    let box, width, height, pixelRatio
    function measure() {
      width = innerWidth
      height = innerHeight
      pixelRatio = devicePixelRatio
      const dpr = Math.min(2,pixelRatio,Math.sqrt(2400000/(width*height)))
      canvas.width = Math.round(width*dpr)
      canvas.height = Math.round(height*dpr)
      ctx.setTransform(dpr,0,0,dpr,0,0)
      mark.style.transform = ''
      const star = mark.getBoundingClientRect()
      const rect = frame.getBoundingClientRect()
      box = {
        startY:star.top+star.height/2, cx:rect.left+rect.width/2, cy:rect.top+rect.height/2,
        dx:rect.width/2+5.5, dy:rect.height/2+5.5, reach:Math.min(width*.452,height*.41),
        maskY:rect.top+rect.height/2-stage.getBoundingClientRect().top,
      }
      if (!still) box.paths = {1:orbitPath(box,1), '-1':orbitPath(box,-1)}
    }
    const duration = this.seconds * 1000
    const start = performance.now()
    return new Promise(resolve => {
      function draw(now) {
        const t = Math.max(0,(now-start)/duration)
        if (t>=1) {
          canvas.remove()
          cover.hidden = true
          stage.style.maskImage = ''
          page.style.opacity = ''
          for (const el of chrome) el.style.opacity = ''
          resolve()
          return
        }
        if (width!==innerWidth || height!==innerHeight || pixelRatio!==devicePixelRatio) measure()
        const progress = still ? 0 : travel(t)
        mark.style.transform = `translateY(${(box.cy-box.startY)*progress}px) scale(${1+progress*.68})`
        mark.style.opacity = 1-ease(t,.39,.59)
        const light = ease(t,.42,.81)
        page.style.opacity = ease(t,.42,.67)
        if (!still) {
          const radius = 210*light
          stage.style.maskImage = light===1 ? '' :
            `radial-gradient(ellipse ${box.dx}px ${box.dy}px at 50% ${box.maskY}px, black ${radius-46}%, transparent ${radius}%)`
          ctx.clearRect(0,0,width,height)
          trails(ctx,t,box,dust,stars)
        }
        for (const el of chrome) el.style.opacity = ease(t,.68,.98)
        requestAnimationFrame(draw)
      }
      draw(start)
    })
  }
}
