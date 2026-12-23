import * as THREE from 'three'

// Draw the stationery at print resolution once. Each paper layer and each
// wing then has its own pivot in 3D, with no further canvas uploads in flight.
function texture(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d'))
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function gradient(g, x, y, w, h, ...colors) {
  const fill = g.createLinearGradient(x,y,w,h)
  colors.forEach((c,i) => fill.addColorStop(i/(colors.length-1),c))
  return fill
}

function shape(g, path, fill, stroke, width=2) {
  const line = new Path2D(path)
  if (fill) {
    g.fillStyle = fill
    g.fill(line)
  }
  if (stroke) {
    g.lineWidth = width
    g.strokeStyle = stroke
    g.stroke(line)
  }
}

function sparkle(g,x,y,r) {
  g.save()
  g.translate(x,y)
  g.scale(r,r)
  shape(g,'M0 -1 Q.04 -.05 .78 0 Q.04 .04 0 1 Q-.04 .04 -.78 0 Q-.04 -.05 0 -1','#fff5c9')
  g.restore()
}

function stationery(text) {
  return texture(800,490,g => {
    g.fillStyle = gradient(g,0,0,70,490,'#fff1d2','#fff9ee','#eed0b5')
    g.fillRect(0,0,800,490)
    g.strokeStyle = '#c6895f'
    g.lineWidth = 1.8
    g.strokeRect(16,16,768,458)
    g.textAlign = 'center'
    g.fillStyle = '#a25c4c'
    g.font = '40px "Kaiti SC", KaiTi, serif'
    g.fillText('致未来的我们',400,92)
    for (const x of [112,570]) {
      g.fillStyle = gradient(g,x,0,x+118,0,'#c5804800','#b76541','#c5804800')
      g.fillRect(x,79,118,2)
    }
    // The flying note contains a preview. The card retains the unabridged text.
    g.fillStyle = '#572a32'
    g.font = '56px "Kaiti SC", KaiTi, "Microsoft YaHei", sans-serif'
    const preview = text.replace(/[^\S\n]+/g,' ').replace(/\n+/g,'\n')
    const chars = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('zh', {granularity:'grapheme'}).segment(preview) : preview
    const lines = [[]]
    for (const part of chars) {
      const char = part.segment ?? part
      const line = lines.at(-1)
      const wrap = (!/[，。？！、,.!?”」]/.test(char) || line.length>15)
        && g.measureText(line.join('')+char).width > 712
      if (char==='\n' || wrap) {
        if (lines.length===3) {
          line.splice(-1,1,'…')
          break
        }
        lines.push([])
      }
      if (char !== '\n') lines.at(-1).push(char)
    }
    lines.forEach((line,i) => g.fillText(line.join(''),400,233 + (i-(lines.length-1)/2)*67,698))
    shape(g,'M400 390 C345 358 390 336 400 359 C410 336 455 358 400 390','#bb5552')
  })
}

function envelope() {
  return texture(800,480,g => {
    shape(g,'M0 0 L420 296 L800 0 V480 H0 Z',
      gradient(g,0,0,800,310,'#fff8df','#eab693','#f7ceb1','#fff3d5'),'#b67654',3)
    g.shadowColor = '#74382277'
    g.shadowBlur = 14
    shape(g,'M0 469 L380 203 Q400 190 420 203 L800 469 V480 H0 Z',
      gradient(g,370,185,430,500,'#ffe2bc','#fff7e2','#f9d3b8'),'#cd9565',2)
    g.shadowBlur = 0
    shape(g,'M12 465 H788 M18 44 V442 M782 44 V442',null,'#be7a4eb0',2)
    for (const x of [43,757]) {
      shape(g,`M${x} 402 l8 18 17 8 -17 8 -8 18 -8 -18 -17 -8 17 -8Z`,'#d3975d')
      sparkle(g,x,428,16)
    }
  })
}

function flap() {
  return texture(800,334,g => {
    const paper = gradient(g,0,0,50,334,'#f8cda8','#fff5d8','#ffe2ca')
    shape(g,'M0 334 L384 7 Q400 -4 416 7 L800 334 Z',paper,'#b7734d',4)
    shape(g,'M27 334 L400 25 L773 334',null,'#d49d68',2)
    shape(g,'M44 334 L400 39 L756 334',null,'#fffdf0',3)
  })
}

function seal() {
  return texture(224,224,g => {
    g.translate(112,112)
    const gold = gradient(g,-80,-100,65,100,'#b96a35','#fff5be','#da8941','#fff3ad','#a24c28')
    const wax = gradient(g,0,-95,0,95,'#ffb496','#c64e55','#922537','#e36864')
    g.beginPath()
    for(let i=0;i<180;i++) {
      const a = i*Math.PI/90
      const r = 97+2*Math.sin(a*7)+3*Math.sin(a*11)
      g.lineTo(r*Math.cos(a),r*Math.sin(a))
    }
    g.closePath()
    g.fillStyle = wax
    g.fill()
    g.strokeStyle = gold
    g.lineWidth = 5
    g.stroke()
    for(const r of [76,67]) {
      g.beginPath()
      g.arc(0,0,r,0,Math.PI*2)
      g.stroke()
    }
    shape(g,'M0 45 C-99 -21 -25 -68 0 -25 C25 -68 99 -21 0 45',gold)
    sparkle(g,-50,-55,23)
  })
}

function butterflyWing() {
  return texture(600,600,g => {
    const rim = gradient(g,32,350,540,22,'#ffd692','#fff9d3','#e9977b','#ffe6bf')
    const top = 'M9 348 C54 234 215 40 539 15 C597 10 588 55 564 104 Q555 118 557 133 Q551 161 526 175 Q525 210 487 229 Q482 265 433 274 Q407 330 286 347 Q157 366 9 348Z'
    const bottom = 'M6 350 C119 298 384 249 432 355 Q456 409 403 437 Q397 480 343 479 Q325 538 244 511 Q216 531 194 570 Q175 591 171 552 Q184 511 144 500 Q77 484 6 350Z'
    for (const [outline,color] of [
      [bottom, gradient(g,45,310,335,543,'#fff1aaa8','#fa9d7acb','#ad4e86ad','#ffbd8a6b')],
      [top, gradient(g,38,350,520,28,'#fff0b3f2','#f79274c4','#a65586a8','#ffc48299')],
    ]) {
      shape(g,outline,color,rim,5)
      g.save()
      g.translate(31,21)
      g.scale(.90,.90)
      shape(g,outline,null,'#ffdeafcf',2)
      g.restore()
    }
    const veins = [
      'M8 346 Q145 250 539 46 M65 310 Q165 146 424 68 M143 269 Q220 135 513 76',
      'M21 344 Q261 314 526 131 M75 333 Q301 335 478 198 M90 344 Q284 353 420 248',
      'M45 356 Q231 360 379 357 M63 360 Q244 384 348 439 M86 367 Q188 442 205 511 M134 402 Q211 426 266 484',
      'M169 292 Q182 174 295 173 Q346 196 316 245 Q286 300 169 292Z',
      'M153 382 Q289 305 325 375 Q349 472 153 382Z',
    ]
    veins.forEach(path => shape(g,path,null,'#ffe4afbe',2.7))
    for (const [x,y,r] of [[501,72,14],[458,94,7],[514,129,11],[480,172,8],[438,214,7],[391,256,5],
      [390,376,12],[354,412,7],[307,465,11],[254,465,6],[217,445,5],[238,246,9],[271,382,5]]) {
      g.fillStyle = '#fff1c4'
      g.beginPath()
      g.ellipse(x,y,r*.75,r,r===11 ? .7 : .3,0,Math.PI*2)
      g.fill()
    }
    for(const [x,y,r] of [[274,218,39],[399,143,24],[178,404,19],[536,65,22],[366,275,16],[265,404,25]]) {
      sparkle(g,x,y,r)
    }
  })
}

export function makeLetter(wish) {
  const root = new THREE.Group()
  const geometry = new THREE.PlaneGeometry()
  function layer(parent, map, width, height, order, color=0xffffff) {
    const mesh = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
      map,color,transparent:true,side:THREE.DoubleSide,toneMapped:false,
      depthWrite:false,depthTest:false,forceSinglePass:true,
    }))
    mesh.scale.set(width,height,1)
    mesh.renderOrder = order
    parent.add(mesh)
    return mesh
  }
  const wing = butterflyWing()
  const wings = [-1,1].map(side=>{
    const hinge = new THREE.Group()
    hinge.position.set(side*.34,.014,0)
    root.add(hinge)
    const sheet = layer(hinge,wing,1.28,1.28,1)
    sheet.position.set(side*.64,.11,0)
    sheet.scale.x *= side
    return {hinge,side}
  })
  layer(root,null,1,.60,2,0xb4615c)
  const lid = new THREE.Group()
  lid.position.y = .30
  root.add(lid)
  const fold = layer(lid,flap(),1,.42,3)
  fold.position.y = .21
  const paper = layer(root,stationery(wish),.89,.545,4)
  layer(root,envelope(),1,.60,5)
  const wax = layer(root,seal(),.22,.22,7)
  wax.position.y = -.064
  return {root,wings,lid,fold,paper,wax}
}
