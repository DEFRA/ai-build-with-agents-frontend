/**
 * The home page clip: plays on its own, unless the person prefers reduced
 * motion, with a button to pause or play it.
 */
export function initClip(figure, window = globalThis.window) {
  const video = figure.querySelector('video')
  const toggle = figure.querySelector('[data-clip-toggle]')
  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches

  function showState() {
    toggle.textContent = video.paused ? 'Play' : 'Pause'
  }

  toggle.hidden = false
  toggle.addEventListener('click', () =>
    video.paused ? video.play() : video.pause()
  )
  video.addEventListener('play', showState)
  video.addEventListener('pause', showState)
  if (!prefersReducedMotion) video.play().catch(showState)
  showState()
}
