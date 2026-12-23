// Recognise only deliberate horizontal swipes. A vertical scroll, a
// multi-touch gesture or a tap on a frame must not advance the story.
export function swipe(stage, navigate) {
  let start
  let ignoreClick = false
  stage.addEventListener('pointerdown', event => {
    ignoreClick = false
    start = event.button===0 && event.isPrimary
      ? { id:event.pointerId, x:event.clientX, y:event.clientY }
      : null
  })
  stage.addEventListener('pointercancel', () => { start = null })
  stage.addEventListener('pointerup', event => {
    if (start?.id!==event.pointerId) return
    const x = event.clientX-start.x
    const y = event.clientY-start.y
    start = null
    if (Math.hypot(x,y)>9) ignoreClick = true
    if (Math.abs(x) < Math.min(stage.clientWidth*.12,63) || Math.abs(x)<1.55*Math.abs(y)) return
    navigate(x<0 ? 1 : -1)
  })
  stage.addEventListener('click', event => {
    if (ignoreClick && event.detail) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    ignoreClick = false
  },true)
}
