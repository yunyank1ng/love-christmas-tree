import './story.css'

const paths = {
  prev: '<path d="M19 12H5m6-6-6 6 6 6" />',
  next: '<path d="M5 12h14m-6-6 6 6-6 6" />',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  maximise: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  minimise: '<path d="M4 9h5V4M15 4v5h5M20 15h-5v5M9 20v-5H4"/>',
  pause: '<path fill="currentColor" stroke="none" d="M6.5 4.5h3.7v15H6.5zM14 4.5h3.7v15H14z"/>',
  play: '<path fill="currentColor" d="M7 4.5 19 12 7 19.5Z"/>',
  skip: '<path d="m4 6 6 6-6 6m9-12 6 6-6 6"/>',
  close: '<path d="M5 5 19 19M5 19 19 5"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zm13 .5 5 5m-5 0 5-5"/>',
  grid: '<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 0Q13 11 22 12Q13 13 12 24Q11 13 2 12Q11 11 12 0"/>',
}

export function icon(name) {
  return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    ${paths[name]}</svg>`
}

export function preload(chapter) {
  const items = chapter?.items || []
  const images = items.map(item => {
    const image = new Image()
    image.decoding = 'async'
    image.fetchPriority = 'low'
    image.src = thumbnail(item)
    image.decode().catch(() => {})
    return image
  })
  // Keep one silent clip off-screen. Reuse this exact element on entry so
  // the browser can retain its buffered bytes even when the CDN ignores Range.
  const item = items.find(entry => entry.type === 'video')
  const video = item && !navigator.connection?.saveData ? createVideo(item) : null
  return {images, video, item}
}

function photo(item, fullSize) {
  const image = new Image(item.width, item.height)
  image.decoding = 'async'
  image.draggable = false
  image.alt = item.caption || '星云相册照片'
  image.src = item.thumb
  // Keep the thumbnail visible while the enlarged viewer decodes the original.
  if (fullSize) {
    const full = new Image()
    full.src = item.src
    full.decode().then(() => {
      if (image.isConnected) image.src = full.src
    }).catch(() => {}) // Continue displaying the thumbnail if offline.
  }
  return image
}

export function thumbnail(item) {
  return item.type==='video' ? './posters/'+item.id+'.webp' : item.thumb
}

function createVideo(item) {
  const video = document.createElement('video')
  video.muted = true
  video.defaultMuted = true
  video.playsInline = true
  video.loop = true
  video.preload = 'auto'
  video.poster = thumbnail(item)
  video.setAttribute('aria-label', item.caption)
  video.src = item.src
  return video
}

function clip(item, figure, prepared) {
  const buffered = prepared?.item === item ? prepared.video : null
  const video = buffered && !buffered.error ? buffered : createVideo(item)
  const size = () => figure.style.setProperty('--ratio', video.videoWidth / video.videoHeight)
  if (video.videoWidth) size()
  else video.addEventListener('loadedmetadata', size, {once:true})
  return video
}

export function buildPage(chapter, { item, onExpand, fullSize = false, prepared } = {}) {
  const items = item ? [item] : chapter.items
  const page = document.createElement('div')
  page.className = 'story-page'
  page.dataset.count = items.length
  page.innerHTML = `
    <div class="story-badge">${icon('star')}<span></span>${icon('star')}</div>
    <div class="story-gallery"></div>`
  page.querySelector('.story-badge span').textContent = chapter.label
  const gallery = page.querySelector('.story-gallery')
  if (items.filter(entry => entry.aspect > 1).length > 1) gallery.classList.add('is-wide')

  for (const entry of items) {
    const figure = document.createElement('figure')
    figure.dataset.id = entry.id
    figure.style.setProperty('--ratio', entry.aspect || 9 / 16)
    const frame = document.createElement(onExpand ? 'button' : 'div')
    frame.className = 'story-frame'
    frame.innerHTML = '<i aria-hidden="true"></i><i aria-hidden="true"></i>'
    if (onExpand) {
      frame.setAttribute('aria-label', `放大查看${entry.caption || chapter.label}`)
      frame.onclick = () => onExpand(entry)
    }
    if (entry.type === 'video') {
      const tag = document.createElement('span')
      tag.className = 'story-silent'
      tag.innerHTML = `${icon('mute')}静音片段`
      frame.append(clip(entry, figure, prepared), tag)
    } else {
      frame.append(photo(entry, fullSize))
    }
    figure.append(frame)
    if (entry.caption) {
      const caption = document.createElement('figcaption')
      caption.textContent = entry.caption
      figure.append(caption)
    }
    gallery.append(figure)
  }
  return page
}

// Cross-fade the previous frame as one inert, short-lived layer. Captions
// and media nodes remain unique, even during rapid keyboard navigation.
export function turnPage(stage, page, direction=1) {
  const previous = stage.querySelector('.story-page')
  const motion = previous && !matchMedia('(prefers-reduced-motion:reduce)').matches
  let imprint
  if (motion && Number(getComputedStyle(previous).opacity)>.55) {
    const box=stage.getBoundingClientRect()
    imprint=document.createElement('div')
    imprint.className='departure'
    imprint.setAttribute('aria-hidden','true')
    for (const media of previous.querySelectorAll('img,video')) {
      if (!media.naturalWidth && media.readyState<2 || (!media.naturalWidth && !media.videoWidth)) continue
      const rect=media.getBoundingClientRect()
      const tile=document.createElement('canvas')
      const density=Math.min(devicePixelRatio,1.5)
      tile.width=Math.min(960,rect.width*density)
      tile.height=Math.min(960,rect.height*density)
      const ctx=tile.getContext('2d')
      ctx.drawImage(media,0,0,tile.width,tile.height)
      Object.assign(tile.style,{
        left:rect.left-box.left+'px',top:rect.top-box.top+'px',
        width:rect.width+'px',height:rect.height+'px',
      })
      imprint.append(tile)
    }
  }
  clearPage(stage)
  stage.scrollTop=0
  page.style.setProperty('--slide',direction*10+'px')
  stage.append(page)
  if (!imprint) return
  stage.append(imprint)
  const fade=imprint.animate([{opacity:.87},{opacity:0,transform:'translateX('+(-direction*14)+'px) scale(.985)'}],
    {duration:360,easing:'ease-out',fill:'both'})
  fade.onfinish=()=>imprint.remove()
}

function releaseVideo(video) {
  video.pause()
  video.removeAttribute('src')
  video.load()
}

export function releasePreload(prepared) {
  if (prepared?.video && !prepared.video.isConnected) releaseVideo(prepared.video)
}

export function clearPage(stage) {
  for (const video of stage.querySelectorAll('video')) releaseVideo(video)
  stage.replaceChildren()
}
