// @vitest-environment jsdom
import { createToaster } from './toasts.js'
import { copyText } from './clipboard.js'
import { randomHex } from './random.js'
import { sha256Hex } from './hash.js'
import { createClock, sleep, StoppedError } from './timing.js'

describe('#createToaster', () => {
  test('Should show a toast and remove it after its lifetime', () => {
    vi.useFakeTimers()
    document.body.innerHTML = '<div data-toasts></div>'
    const container = document.querySelector('[data-toasts]')
    const toast = createToaster(container, 1000)

    toast('Saved', 'success')
    toast('Plain')
    expect(container.children[0].className).toBe('app-toast app-toast--success')
    expect(container.children[1].className).toBe('app-toast')

    vi.advanceTimersByTime(1000)
    expect(container.children).toHaveLength(0)
    vi.useRealTimers()
  })

  test('Should show at most three toasts, dropping the oldest', () => {
    document.body.innerHTML = '<div data-toasts></div>'
    const container = document.querySelector('[data-toasts]')
    const toast = createToaster(container)

    for (const text of ['One', 'Two', 'Three', 'Four']) toast(text)

    expect(
      [...container.children].map((element) => element.textContent)
    ).toEqual(['Two', 'Three', 'Four'])
  })
})

describe('#copyText', () => {
  test('Should say when the text is copied, and when the browser blocks it', async () => {
    const toast = vi.fn()

    await copyText('hello', 'Copied', toast, {
      writeText: () => Promise.resolve()
    })
    await copyText('hello', 'Copied', toast, {
      writeText: () => Promise.reject(new Error('blocked'))
    })

    expect(toast.mock.calls).toEqual([
      ['Copied', 'success'],
      ['Copy was blocked by the browser', 'warning']
    ])
  })
})

describe('#randomHex', () => {
  test('Should give hex of the length asked for', () => {
    expect(randomHex(16)).toMatch(/^[0-9a-f]{16}$/)
    expect(randomHex(3, { getRandomValues: (bytes) => bytes.fill(255) })).toBe(
      'fff'
    )
  })
})

describe('#sha256Hex', () => {
  test('Should hash text', async () => {
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    )
  })
})

describe('#createClock', () => {
  test('Should measure time since it was last restarted', () => {
    let now = 100
    const clock = createClock({
      monotonicNow: () => now,
      wallNow: () => new Date('2026-12-10T09:00:00Z')
    })

    now = 350
    expect(clock.elapsed()).toBe(250)
    clock.restart()
    expect(clock.elapsed()).toBe(0)
    expect(clock.isoNow()).toBe('2026-12-10T09:00:00.000Z')
    expect(clock.today().getUTCDate()).toBe(10)
  })

  test('Should use the browser clock by default', () => {
    expect(typeof createClock().now()).toBe('number')
  })
})

describe('#sleep', () => {
  test('Should wait, and stop early when its signal aborts', async () => {
    await expect(sleep(1)).resolves.toBeUndefined()

    const controller = new AbortController()
    const waiting = sleep(10000, controller.signal)
    controller.abort()
    await expect(waiting).rejects.toBeInstanceOf(StoppedError)

    await expect(sleep(1, controller.signal)).rejects.toThrow('Stopped')
  })
})
