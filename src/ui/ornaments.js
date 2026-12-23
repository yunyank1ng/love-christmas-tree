export const binaryStar = `<svg viewBox="-80 -44 160 88" width="160" height="88" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="orbit-light" x1="0" y1="0" x2="1" y2=".28">
      <stop stop-color="#ffc6bf" stop-opacity=".26"/>
      <stop offset=".46" stop-color="#ffe3bb"/>
      <stop offset="1" stop-color="#ffbeaf" stop-opacity=".63"/>
    </linearGradient>
  </defs>
  <g stroke="url(#orbit-light)" stroke-width=".86">
    <ellipse rx="55" ry="17" transform="rotate(-21)" />
    <ellipse rx="42" ry="15" transform="rotate(26)" opacity=".69"/>
  </g>
  <g fill="currentColor">
    <path d="M-3-29C-1  -6 0-4 17-1C0 1-1 4-3 27C-5 4-6 1-23-1C-6-4-5-6-3-29Z"/>
    <path d="M19-28Q20-17 29-16Q20-15 19-4Q18-15 9-16Q18-17 19-28"/>
    <path d="M-39 6Q-38 14-32 15Q-38 16-39 24Q-40 16-46 15Q-40 14-39 6" fill="#ffcbbe"/>
    <g transform="rotate(-21)">
      <circle r="1.88"><animateMotion dur="16s" repeatCount="indefinite" path="M55 0A55 17 0 1 1-55 0A55 17 0 1 1 55 0"/></circle>
    </g>
    <g transform="rotate(26)">
      <circle r="1.5" fill="#ffc0ad"><animateMotion dur="13s" repeatCount="indefinite" path="M-42 0A42 15 0 1 0 42 0A42 15 0 1 0-42 0"/></circle>
    </g>
    <circle cx="-23" cy="-25" r="1.25"/>
  </g>
</svg>`

export const twinkle = `<svg aria-hidden="true" width="26" height="26" viewBox="0 0 28 28" fill="currentColor">
  <path d="M11 4Q12 15 21 16Q12 17 11 27Q10 17 1 16Q10 15 11 4M21 0Q21.6 6 27 7Q21.6 7.5 21 14Q20.5 7.5 15 7Q20.5 6 21 0M4 1Q4 5 8 5Q4 5 4 9Q4 5 0 5Q4 5 4 1"/>
</svg>`

const yearLights = [[16,22],[65,10.5],[115,10.5],[164,22]]
export const years = '<svg class="year-stars" aria-hidden="true" viewBox="0 0 180 32">'
  + '<defs><polygon id="year-star" points="0,-10 2,-2 8,0 2,2 0,10 -2,2 -8,0 -2,-2"/></defs>'
  + '<path d="M16 22Q90 -4 164 22"/>'
  + yearLights.map(([x,y],i) =>
    `<use href="#year-star" x="${x}" y="${y}" style="--delay:${160+460*i}ms"/>`).join('')
  + '</svg>'

// Four lights for the four Christmas Eves, suspended along fine golden arcs.
export const wishStars = `<svg class="wish-stars" aria-hidden="true" viewBox="0 0 360 158" fill="none">
  <defs>
    <linearGradient id="thread-gold" x1="0%" y1="100%" x2="100%" y2="10%">
      <stop stop-color="#ffc28b" stop-opacity=".15"/><stop offset=".53" stop-color="#ffdeb0" stop-opacity=".92"/><stop offset="1" stop-color="#f8a78b" stop-opacity=".12"/>
    </linearGradient>
    <path id="wish-light" d="M0-11Q.8-1 7 0Q.8 1 0 11Q-.8 1-7 0Q-.8-1 0-11" fill="#ffe2b5"/>
  </defs>
  <g stroke="url(#thread-gold)" stroke-width=".6">
    <path d="M-4 122 Q42 46 134 -6 M-4 106 Q82 62 86 -8 M218 -4 Q274 17 368 138 M282 -5 Q288 77 369 99"/>
    <path stroke-dasharray="1 4" d="M-8 135 Q73 34 156 -7 M215 -12 Q281 35 365 153"/>
  </g>
  <g fill="#ffe6c2">
    <circle cx="29" cy="54" r="1.3"/><circle cx="99" cy="26" r="1"/><circle cx="75" cy="104" r=".85"/>
    <circle cx="65" cy="122" r="1.5"/><circle cx="308" cy="99" r="1.15"/><circle cx="254" cy="71" r="1.15"/>
    <circle cx="267" cy="99" r=".7"/><circle cx="280" cy="38" r=".9"/><circle cx="105" cy="57" r="1.45"/>
    <circle cx="285" cy="16" r="1.4"/><circle cx="41" cy="84" r="1.3"/><circle cx="341" cy="101" r=".8"/>
    <circle cx="111" cy="91" r=".7"/><circle cx="54" cy="37" r=".7"/><circle cx="276" cy="137" r="1.2"/>
  </g>
  <use href="#wish-light" transform="translate(42 74)"/>
  <use href="#wish-light" transform="translate(78 30) scale(.65)"/>
  <use href="#wish-light" transform="translate(272 29) scale(.7)"/>
  <use href="#wish-light" transform="translate(320 73)"/>
</svg>`

export const jewel = `<svg viewBox="-82 -68 164 136" width="164" height="136" fill="none" stroke="currentColor" aria-hidden="true">
  <g stroke-width=".65">
    <circle r="39" stroke-dasharray="1.7 5.1" opacity=".76"/>
    <circle r="31.8" opacity=".48"/>
    <path d="M0-59 9-10 42 0 9 10 0 59-9 10-42 0-9-10Z"/>
    <path d="M0-51 6-7 28 0 6 7 0 51-6 7-28 0-6-7Z" fill="currentColor" />
    <path d="M-26-26 0-6 26-26 6 0 26 26 0 6-26 26-6 0Z"/>
    <path d="M-69 0H69M0-68V68" opacity=".6"/>
  </g>
  <g fill="currentColor" stroke="none">
    <path d="M-56-8Q-56 0-50 0Q-56 0-56 8Q-56 0-62 0Q-56 0-56-8M56-8Q56 0 62 0Q56 0 56 8Q56 0 50 0Q56 0 56-8"/>
    <circle r="1.7" cx="-43" cy="-21"/><circle r="1.7" cx="43" cy="21"/>
    <circle r="1.5" cx="32" cy="-32"/><circle r="1.5" cx="-32" cy="32"/>
    <circle r="1.2" cx="73"/><circle r="1.2" cx="-73"/>
    <path d="M-23-54Q-23-45-16-45Q-23-45-23-36Q-23-45-30-45Q-23-45-23-54M23 54Q23 45 16 45Q23 45 23 36Q23 45 30 45Q23 45 23 54"/>
    <circle r="4.6" fill="#fffde7"/>
  </g>
</svg>`

export const heart = `<svg aria-hidden="true" width="26" height="26" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.45">
  <path d="M16 26C12 23 4.7 18.4 4.7 12a6 6 0 0 1 11.3-2.5A6 6 0 0 1 27.2 12C27.2 18.3 20 23 16 26Z"/>
  <path d="M7 15Q-3 24 10 21Q22 18 29 12" stroke-width="1.15"/>
  <path d="M26 0Q26 6 31.7 6Q26 6 26 12Q26 6 20 6Q26 6 26 0" fill="currentColor" stroke="#071126" stroke-width=".5"/>
</svg>`

const paths = {
  shuffle: '<path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c1.6 0 3-1.6 4.2-3.4M14 9c1.2-1.8 2.5-3 4-3h3m-3-3 3 3-3 3"/>',
  themes: '<circle cx="12" cy="12" r="9"/><path d="M4 13.5C8 9 13 17 20 9M6 17c5-4 7 2 12-2M7 8h2M13 7h1"/>',
  galaxy: '<ellipse cx="12" cy="12" rx="12" ry="4.4" transform="rotate(-36 12 12)"/><circle cx="12" cy="12" r="2"/><path d="M6 4v4M4 6h4m10 10v4m-2-2h4"/>',
  wish: '<path d="M12 1.7 15 9l7 1-5.4 5 .9 7-5.5-3.6L6 22l1.4-7-5.4-5 7-1Z"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4.5 2.5"/>',
  replay: '<path d="M4 10a8 8 0 1 1 2 7M4 4v6h6"/><path d="m11 10 4 2-4 2z"/>',
  tree: '<path d="m12 2-6 8h3l-5 6h4l-3 3h14l-3-3h4l-5-6h3Zm0 17v3"/>',
  film: '<path d="m8 5 11 7-11 7z" fill="currentColor"/>',
  stack: '<rect x="8" y="4" width="12" height="12" rx="2"/><path d="M15 20H6a2 2 0 0 1-2-2V9"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
}
export const icon = name => `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24"
  fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`
