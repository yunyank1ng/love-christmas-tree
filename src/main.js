import './styles.css'
import { GalaxyTreeScene } from './scene/GalaxyTreeScene.js'
import { MusicPlayer } from './audio/MusicPlayer.js'
import { StoryShowcase } from './ui/StoryShowcase.js'
import { FrostReveal } from './ui/FrostReveal.js'
import { ChapterModal } from './ui/ChapterModal.js'
import { LetterModal } from './ui/LetterModal.js'
import { ControlsBar } from './ui/ControlsBar.js'
import { binaryStar, twinkle, heart, years } from './ui/ornaments.js'
import galleryOnly from './gallery.json'

const $ = selector => document.querySelector(selector)

async function init() {
  const response = await fetch('./data/memories.json')
  if (!response.ok) throw Error('回忆清单暂时无法读取')
  const data = await response.json()
  data.days = Math.round((Date.parse(data.anniversaryEnd)-Date.parse(data.anniversaryStart))/86400000)
  const cover = $('#cover'), days = $('#days'), tree = $('#tree')
  const audio = new MusicPlayer($('#music'),data.music)
  days.innerHTML = `${heart}相爱第 <b>${data.days}</b> 天`
  $('.cover-days b').textContent = data.days
  $('.binary-star').innerHTML = binaryStar
  $('#dates').textContent = data.title
  $('h1').textContent = data.subtitle
  $('#enter').insertAdjacentHTML('afterbegin',twinkle)
  $('#enter').insertAdjacentHTML('beforeend',`<svg aria-hidden="true" width="26" height="16" viewBox="0 0 26 16" fill="none" stroke="currentColor" stroke-width="1.2">
    <path d="M1 8h23M17 2l7 6-7 6"/></svg>`)
  $('.listening').hidden = !data.music?.src

  // Optional gallery-only photographs sit in the middle band of the nebula spread.
  const photos = data.items.filter(item => item.type === 'image')
  const middle = Math.floor(photos.length / 2)
  const gallery = {
    label: '星云相册', gallery: true,
    items: [...photos.slice(0,middle), ...galleryOnly, ...photos.slice(middle)],
  }
  const album = new ChapterModal(data,()=>{
    if (story.previewing) story.returnFromAlbum()
    else scene.zoomOut()
  })
  const letter = new LetterModal(data.letter, data.anniversaryEnd)
  const scene = new GalaxyTreeScene($('#galaxy'), { ...data, gallery }, {
    onPhoto: (item, inGallery) => album.open(inGallery ? gallery : data.chapters[item.order-1],item),
    onWish: () => bar.wish(),
    onGift: origin => letter.open(origin),
    onChime: event => audio.chime(event),
    onLit: () => {
      days.hidden = tree.hidden = false
      bar.hints.show()
      if (audio.button && data.music?.src) audio.button.hidden = false
    },
  })
  const bar = new ControlsBar(tree,scene,data,album,play)
  const gathering = $('#gathering')
  gathering.insertAdjacentHTML('beforeend',years)
  gathering.onanimationend = event => {
    if (event.target!==gathering) return
    gathering.hidden = true
    scene.setMode('tree')
  }
  const story = new StoryShowcase($('#story'), data, album, () => {
    scene.setMode('gathering')
    if (audio.button) audio.button.hidden = true
    gathering.hidden = false
  })
  function play(reveal) {
    gathering.hidden = days.hidden = tree.hidden = true
    scene.setMode('story',reveal?.seconds)
    story.start(reveal)
  }

  cover.hidden = false
  $('#enter').onclick = () => {
    cover.inert = true
    audio.enter()
    play(new FrostReveal(cover))
  }
  if (new URLSearchParams(location.search).get('e2e') === '1') {
    window.sceneSnapshot = () => scene.snapshot()
  }
}

init().catch(error => {
  console.error(error)
  $('main').textContent = '星河加载失败，请检查网络和浏览器的 WebGL 支持后刷新。'
})
