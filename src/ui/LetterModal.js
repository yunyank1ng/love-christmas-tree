import { icon, binaryStar } from './ornaments.js'
import './letter.css'

export class LetterModal {
  constructor(letter, stampDate = '') {
    const postmark = (letter.date || stampDate || '12.24').replaceAll('-', '.')
    const dialog = document.createElement('dialog')
    dialog.id = 'letter-modal'
    dialog.setAttribute('aria-labelledby', 'letter-title')
    dialog.innerHTML = `
      <button data-close aria-label="关闭信笺" autofocus>${icon('close')}</button>
      <div class="letter-mark" aria-hidden="true">${binaryStar.replaceAll('orbit-light','letter-orbit')}</div>
      <article tabindex="0" aria-labelledby="letter-title">
        <h2 id="letter-title"></h2>
        <div class="letter-body"></div>
        <footer><svg class="postmark" viewBox="-46 -46 92 92" aria-hidden="true" fill="none" stroke="currentColor">
          <circle r="43" stroke-width="1.4"/><circle r="40" stroke-dasharray="1 2"/>
          <circle r="26"/><path id="stamp-arc" d="M-32 2a32 32 0 0 1 64 0"/>
          <text fill="currentColor" stroke="none" text-anchor="middle" font-family="Georgia,serif" font-size="10" letter-spacing="2"><textPath href="#stamp-arc" startOffset="50%">${postmark}</textPath></text>
          <path d="M0 14C-3 10-17 4-17-5a8.8 8.8 0 0 1 17-3 8.8 8.8 0 0 1 17 3C17 4 3 11 0 14Z" fill="currentColor"/>
          <path d="M-19 27h38M-12 31h24M-7 35H7"/>
        </svg><span></span></footer>
      </article>
      <button class="letter-more" aria-label="继续读信" hidden>
        <svg aria-hidden="true" width="90" height="16" viewBox="0 0 90 16" fill="none" stroke="currentColor">
          <path d="M1 6h28m32 0h28" opacity=".5"/><path d="m36 4 9 7 9-7" stroke-width="1.4"/>
        </svg>
      </button>`
    this.dialog = dialog
    this.page = dialog.querySelector('article')
    dialog.querySelector('h2').textContent = letter.title
    const body = dialog.querySelector('.letter-body')
    for (const paragraph of letter.paragraphs) {
      const p = document.createElement('p')
      for (const part of paragraph.split(/(\d+ 月 \d+ 日|\d+ 年|\d+ 天)/g)) {
        if (!/^\d+ (月 \d+ 日|年|天)$/.test(part)) p.append(part)
        else {
          const date = document.createElement('span')
          date.textContent = part
          p.append(date)
        }
      }
      body.append(p)
    }
    dialog.querySelector('footer span').textContent = letter.signature
    const more = dialog.querySelector('.letter-more')
    this.updateFold = () => {
      const { scrollTop, clientHeight, scrollHeight } = this.page
      more.hidden = scrollTop + clientHeight >= scrollHeight - 2
      this.page.classList.toggle('has-more', !more.hidden)
    }
    more.onclick = () => this.page.scrollBy({
      top: Math.max(64, this.page.clientHeight - 64),
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
    })
    this.page.addEventListener('scroll', this.updateFold, {passive:true})
    new ResizeObserver(this.updateFold).observe(this.page)
    dialog.querySelector('[data-close]').onclick = () => dialog.close()
    // The pointer that opens the gift may finish over the backdrop. Only
    // dismiss when a new press starts outside the letter.
    dialog.onpointerdown = event => {
      const r = dialog.getBoundingClientRect()
      if (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom)
        dialog.close()
    }
    document.body.append(dialog)
  }

  open(origin) {
    this.dialog.style.setProperty('--origin-x', (origin.x - innerWidth/2)+'px')
    this.dialog.style.setProperty('--origin-y', (origin.y - innerHeight/2)+'px')
    this.dialog.showModal()
    this.page.scrollTop = 0
    this.updateFold()
  }
}
