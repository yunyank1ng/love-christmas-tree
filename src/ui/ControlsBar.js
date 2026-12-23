import './controls.css'
import './wish.css'
import { buildTimeline } from './Timeline.js'
import { GroundHints } from './GroundHints.js'
import { jewel, icon, twinkle, wishStars } from './ornaments.js'
import { giftsSlot } from '../extensions/giftsSlot.js'

const colors = ['#ffc09b, #ec5587','#96f7ff, #6396ff','#ffdc79, #16b98b','#efa9f4, #9666f6']
const themes = ['粉金玫瑰星河','冰蓝极光','经典绿金','紫罗兰星云']
const wishKey = 'galaxy.christmas.wish'
const blessing = '向星星许下的愿望，都会慢慢实现。'
const prompt = '写下一个属于我们的圣诞愿望'

function button(id, symbol, name, short=name) {
  return `<button id="${id}" title="${name}" aria-label="${name}">${icon(symbol)}<span>${name}</span><small>${short}</small></button>`
}

function setupWish(card, scene) {
  const message = document.createElement('div')
  message.className = 'wish-blessing'
  message.setAttribute('role','status')
  document.body.append(message)
  let dismiss
  const clearMessage = () => {
    clearTimeout(dismiss)
    message.textContent = ''
  }
  document.addEventListener('pointerdown',clearMessage)
  document.addEventListener('keydown',clearMessage)
  const form = card.querySelector('form')
  const input = form.querySelector('textarea')
  const cancel = form.querySelector('[data-cancel]')
  const result = card.querySelector('.wish-result')
  const text = result.querySelector('.wish-text')
  const edit = result.querySelector('[data-edit]')
  const storageNote = result.querySelector('.wish-storage')
  try {
    text.textContent = localStorage.getItem(wishKey)?.trim() || ''
  } catch {
    // The card also works when the browser blocks persistent storage.
  }
  function showSaved() {
    form.hidden = Boolean(text.textContent)
    result.hidden = !form.hidden
    input.setCustomValidity('')
  }
  showSaved()
  if (text.textContent) scene.lightWish()
  card.addEventListener('close', () => {
    scene.finishWish()
    showSaved()
  })
  card.addEventListener('cancel', event => {
    if (!form.inert) return
    event.preventDefault()
    scene.finishWish()
  })
  edit.onclick = () => {
    input.value = text.textContent
    result.hidden = true
    form.hidden = cancel.hidden = false
    input.focus()
  }
  cancel.onclick = () => {
    showSaved()
    edit.focus()
  }
  input.oninput = () => input.setCustomValidity('')
  form.onsubmit = async event => {
    event.preventDefault()
    if (form.inert) return
    const wish = input.value.trim()
    if (!wish) {
      input.setCustomValidity('先写下心愿吧')
      input.reportValidity()
      return
    }
    try {
      localStorage.setItem(wishKey, wish)
      storageNote.hidden = true
    } catch {
      storageNote.hidden = false
    }
    text.textContent = wish
    text.scrollTop = 0
    input.blur()
    form.inert = true
    card.classList.add('sending')
    card.setAttribute('aria-busy','true')
    const fade = Promise.allSettled(card.getAnimations().map(a => a.finished))
    await scene.sendWish(wish,fade)
    scene.lightWish()
    card.close()
    card.classList.remove('sending')
    card.removeAttribute('aria-busy')
    form.inert = false
    showSaved()
    message.textContent = blessing
    dismiss = setTimeout(clearMessage,3600)
  }
}

export class ControlsBar {
  constructor(root, scene, data, album, replay) {
    this.scene = scene
    this.root = root
    root.innerHTML = `
      <div class="ground-hints" hidden>
        <button data-cuddle aria-label="让小雪人靠在一起">碰一碰</button>
        <button data-unwrap aria-label="拆开礼物，读一封信">拆礼物</button>
      </div>
      <div class="tree-dock">
        <nav class="memories" aria-label="回忆">
          ${button('replay','replay','重播回忆','重播')}
          ${button('timeline-toggle','time','时光轴')}
        </nav>
        <nav class="tools" aria-label="圣诞树">
          ${button('themes-toggle','themes','切换主题','主题')}
          ${button('shuffle','shuffle','换一批挂件','换照片')}
          ${button('spread','galaxy','星云散开','星云')}
          ${button('wish','wish','圣诞星愿','星愿')}
        </nav>
      </div>
      <div class="panel-shade" hidden></div>
      <section class="tree-panel" id="themes" aria-labelledby="theme-heading" hidden>
        <div class="panel-head"><h3 id="theme-heading">星河配色</h3>
          <button data-dismiss aria-label="关闭主题选择">${icon('close')}</button>
        </div>
        <div class="theme-options">${themes.map((name,i)=>`<button data-theme-index="${i}">
          <i style="--sky:${colors[i]}"></i>${name}${icon('check')}</button>`).join('')}
        </div>
      </section>
      <section class="tree-panel" id="timeline" aria-labelledby="time-heading" hidden>
        <div class="panel-head"><h3 id="time-heading">时光轴</h3>
          <span>01 &nbsp;—&nbsp; ${data.chapters.length}</span>
          <button data-dismiss aria-label="关闭时光轴">${icon('close')}</button>
        </div>
        <div class="moments"></div>
        <div class="moment-detail"></div>
      </section>`
    this.hints = new GroundHints(root.querySelector('.ground-hints'),scene)
    const get = id=>root.querySelector('#'+id)
    const panels = ['themes','timeline']
    const shade = root.querySelector('.panel-shade')
    let active
    const panel = (name, keyboard=false) => {
      const next = active===name ? null : name
      if (active) {
        get(active).hidden = true
        get(active+'-toggle').setAttribute('aria-expanded','false')
        if (!next && keyboard) get(active+'-toggle').focus({preventScroll:true})
      }
      active = next
      shade.hidden = !active
      if (!active) return
      const current = get(active)
      if (active==='timeline' && !current.querySelector('[data-order]')) {
        buildTimeline(current,data.chapters,chapter=>{
          if (scene.focus) return
          panel(null,true)
          album.open(chapter)
        })
      }
      current.hidden = false
      get(active+'-toggle').setAttribute('aria-expanded','true')
      if (keyboard) current.querySelector('[aria-pressed=true],[data-order]')?.focus()
    }
    for (const key of panels) {
      const toggle = get(key+'-toggle')
      toggle.setAttribute('aria-controls',key)
      toggle.setAttribute('aria-expanded','false')
      toggle.onclick = e=>panel(key,!e.detail)
      get(key).querySelector('[data-dismiss]').onclick = ()=>panel(null,true)
    }
    document.addEventListener('pointerdown',event=>{
      if (active && !event.target.closest('.tree-panel,[aria-controls]')) panel()
    })
    document.addEventListener('keydown',event=>{
      if (active && event.key==='Escape') panel(null,true)
    })
    const choose = i => {
      get('themes').querySelectorAll('[data-theme-index]').forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)))
      get('themes-toggle').title = themes[i]
      root.style.setProperty('--accent',colors[i].split(',')[1])
      scene.setTheme(i)
      panel()
    }
    choose(0)
    get('themes').onclick = e=>{
      const choice = e.target.closest('[data-theme-index]')
      if (choice) choose(+choice.dataset.themeIndex)
    }
    this.gallery = open => {
      root.classList.toggle('is-gallery',open)
      const spread = get('spread')
      const label = open ? '聚合成树' : '星云散开'
      spread.setAttribute('aria-label',label)
      spread.title = label
      spread.innerHTML = icon(open?'tree':'galaxy')+'<span>'+label+'</span><small>'+(open?'聚合':'星云')+'</small>'
      get('shuffle').hidden = open
      spread.setAttribute('aria-pressed',String(open))
    }
    get('spread').onclick = () => {
      if (scene.focus) return
      const open = !scene.destination
      this.gallery(open)
      scene.setGallery(open)
    }
    get('shuffle').onclick = () => {
      if (!scene.focus && !scene.photos.changing) scene.photos.reshuffle(scene.time)
    }
    get('replay').onclick = () => {
      panel()
      this.gallery(false)
      replay()
    }
    get('wish').onclick = () => this.wish()

    const card = document.querySelector('#wish-card')
    card.innerHTML = `<button data-close aria-label="关闭" autofocus>${icon('close')}</button>
      ${wishStars}
      ${jewel}
      <div class="eyebrow"><i></i>圣诞星愿<i></i></div>
      <h2>圣诞快乐</h2>
      <div class="wish-dates">${data.title.replace('—','<span>♥</span>')}</div>
      <p>在一起第 <b>${data.days}</b> 天</p>
      <div class="wish-panel">
        <form>
          <textarea id="wish-input" rows="2" spellcheck="false" placeholder="${prompt}" aria-label="${prompt}" required></textarea>
          <div class="wish-actions">
            <button type="button" data-cancel hidden>取消</button>
            <button type="submit">${twinkle}放飞心愿星</button>
          </div>
        </form>
        <div class="wish-result" hidden>
          <div role="status">
            <div class="wish-label">${icon('wish')}我们的圣诞愿望</div>
            <div class="wish-text" tabindex="0"></div>
            <div class="wish-hint">${blessing}</div>
            <div class="wish-storage" hidden>浏览器未能保存，心愿只在本次打开页面时保留。</div>
          </div>
          <button type="button" data-edit>修改愿望</button>
        </div>
      </div>`
    setupWish(card,scene)
    giftsSlot(card,data)
    card.querySelector('[data-close]').onclick = () => card.close()
    // A touch that opens the card on pointerup can generate a click on
    // its backdrop. Only dismiss on a fresh press outside the card.
    card.onpointerdown = e=>{
      if (card.classList.contains('sending')) {
        e.preventDefault()
        scene.finishWish()
        return
      }
      const rect=card.getBoundingClientRect()
      if (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) card.close()
    }
    this.card = card
    this.panel = panel
  }

  wish() {
    if (this.scene.focus || this.card.open) return
    this.panel()
    this.scene.launch()
    this.card.showModal()
  }
}
