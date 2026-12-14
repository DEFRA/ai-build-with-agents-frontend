import { createSession } from '../mission/session.js'
import { sha256Hex } from '../common/hash.js'
import { StoppedError } from '../common/timing.js'

/**
 * A clock that only moves when told to, so tests run in no real time.
 */
export function createFakeClock(start = new Date('2026-12-10T09:00:00Z')) {
  let now = 0
  let startedAt = 0
  return {
    now: () => now,
    advance(milliseconds) {
      now += milliseconds
    },
    restart() {
      startedAt = now
    },
    elapsed: () => Math.round(now - startedAt),
    isoNow: () => new Date(start.getTime() + now).toISOString(),
    today: () => new Date(start.getTime() + now)
  }
}

/**
 * Answers a person's dialogs: by default it approves, merges and accepts.
 * Pass `decide(request)` to answer differently; return an answer object or
 * null for the default.
 */
export function defaultAnswer(request) {
  const preferred = ['approve', 'merge', 'accept', 'continue', 'raise']
  const option =
    request.options?.find((item) => preferred.includes(item.id)) ??
    request.options?.[0]
  return {
    choice: option?.id ?? 'ok',
    reason: 'A test reason',
    fields: Object.fromEntries(
      (request.fields ?? []).map((field) => [field.name, field.value ?? ''])
    ),
    ticks: (request.ticks ?? []).map((tick) => tick.id),
    milliseconds: 2500
  }
}

export function createFakeSession({ decide = () => null, random = 0.5 } = {}) {
  const clock = createFakeClock()
  const asked = []
  const toasts = []
  const navigations = []
  const copied = []
  let counter = 0
  const ui = {
    askPerson: async (request) => {
      asked.push(request)
      return decide(request) ?? defaultAnswer(request)
    },
    answerAllQuestions: () => {},
    hideQuestion: () => {},
    showQuestion: () => {},
    toast: (text, kind) => toasts.push({ text, kind }),
    changed: () => {},
    navigate: (view) => navigations.push(view),
    copy: (text, message) => copied.push({ text, message }),
    startReplay: () => {},
    toggleReplay: () => {}
  }
  const session = createSession({
    clock,
    hash: sha256Hex,
    randomHex: (bytes) => {
      counter += 1
      return counter.toString(16).padStart(bytes * 2, '0')
    },
    sleep: async (milliseconds, signal) => {
      await Promise.resolve()
      if (signal?.aborted) {
        throw new StoppedError()
      }
      clock.advance(milliseconds)
    },
    random: () => random,
    ui
  })
  return { session, clock, asked, toasts, navigations, copied }
}
