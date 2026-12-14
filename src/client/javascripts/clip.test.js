// @vitest-environment jsdom
import { initClip } from './clip.js'

function setUp(prefersReducedMotion) {
  document.body.innerHTML = `<figure data-module="app-clip"><video></video><button data-clip-toggle hidden>Pause</button></figure>`
  const figure = document.querySelector('figure')
  const video = figure.querySelector('video')
  let paused = true
  Object.defineProperty(video, 'paused', { get: () => paused })
  video.play = vi.fn(() => {
    paused = false
    video.dispatchEvent(new Event('play'))
    return Promise.resolve()
  })
  video.pause = vi.fn(() => {
    paused = true
    video.dispatchEvent(new Event('pause'))
  })
  const fakeWindow = { matchMedia: () => ({ matches: prefersReducedMotion }) }
  initClip(figure, fakeWindow)
  return { figure, video, toggle: figure.querySelector('[data-clip-toggle]') }
}

describe('#initClip', () => {
  test('Should play the clip and let the person pause it', () => {
    const { video, toggle } = setUp(false)

    expect(toggle.hidden).toBe(false)
    expect(toggle.textContent).toBe('Pause')
    toggle.click()
    expect(video.pause).toHaveBeenCalled()
    expect(toggle.textContent).toBe('Play')
    toggle.click()
    expect(toggle.textContent).toBe('Pause')
  })

  test('Should start paused when the person prefers reduced motion', () => {
    const { video, toggle } = setUp(true)

    expect(video.play).not.toHaveBeenCalled()
    expect(toggle.textContent).toBe('Play')
  })
})
