/**
 * Time helpers that tests can replace: a clock that knows when the mission
 * started, and a sleep that a kill switch can cut short.
 */

export function createClock({
  monotonicNow = () => globalThis.performance.now(),
  wallNow = () => new Date()
} = {}) {
  let startedAt = monotonicNow()
  return {
    now: monotonicNow,
    restart() {
      startedAt = monotonicNow()
    },
    elapsed() {
      return Math.round(monotonicNow() - startedAt)
    },
    isoNow() {
      return wallNow().toISOString()
    },
    today: wallNow
  }
}

export class StoppedError extends Error {
  constructor(message = 'Stopped') {
    super(message)
    this.name = 'StoppedError'
  }
}

export function sleep(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new StoppedError())
      return
    }
    const timer = setTimeout(resolve, milliseconds)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new StoppedError())
      },
      { once: true }
    )
  })
}
