import { CHECK_LABELS, WORDS_TO_AVOID } from './data.js'

/**
 * Marks an agent's answer against a test's checks, the same way the live
 * service does. The answer is JSON; the text checked is every text value in it.
 */

export function parseAnswer(text) {
  try {
    return JSON.parse(text)
  } catch {
    const object = text.match(/\{[\s\S]*\}/)
    if (!object) return null
    try {
      return JSON.parse(object[0])
    } catch {
      return null
    }
  }
}

export function textValues(value) {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(textValues)
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(textValues)
  }
  return []
}

function wordsToAvoidIn(text) {
  const cleaned = ` ${text.toLowerCase().replace(/[^a-z ]/g, ' ')} `
  const found = WORDS_TO_AVOID.filter((word) =>
    ['', 's', 'd', 'ing'].some((ending) =>
      cleaned.includes(` ${word}${ending} `)
    )
  )
  return [...new Set(found)].sort()
}

const MARKERS = {
  contains: (value, { text }) => {
    const ok = text.toLowerCase().includes(value.toLowerCase())
    return {
      ok,
      detail: ok ? `Includes '${value}'` : `Doesn't include '${value}'`
    }
  },
  not_contains: (value, { text }) => {
    const ok = !text.toLowerCase().includes(value.toLowerCase())
    return {
      ok,
      detail: ok ? `Doesn't include '${value}'` : `Includes '${value}'`
    }
  },
  json_keys: (value, { answer }) => {
    const keys = value
      .split(',')
      .map((key) => key.trim())
      .filter(Boolean)
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
      return { ok: false, detail: "The reply isn't a JSON object" }
    }
    const missing = keys.filter((key) => !(key in answer))
    return {
      ok: !missing.length,
      detail: missing.length
        ? `Missing ${missing.join(', ')}`
        : `Has ${keys.join(', ')}`
    }
  },
  max_words: (value, { text }) => {
    const words = text.split(/\s+/).filter(Boolean).length
    const limit = Number(value) || 0
    return { ok: words <= limit, detail: `${words} words (limit ${limit})` }
  },
  plain_english: (_value, { text }) => {
    const found = wordsToAvoidIn(text)
    return {
      ok: !found.length,
      detail: found.length ? `Uses ${found.join(', ')}` : 'No words to avoid'
    }
  }
}

/** Marks one check. Judge checks use the pre-set mark passed in. */
export function markCheck(check, answerText, judgeMark) {
  const value = String(check.value ?? '').trim()
  if (check.type === 'judge') {
    return {
      ...check,
      ok: Boolean(judgeMark?.pass),
      detail: judgeMark?.reason ?? 'No reason given',
      byJudge: true
    }
  }
  const marker = MARKERS[check.type]
  if (!marker) {
    return { ...check, ok: false, detail: `Unknown check '${check.type}'` }
  }
  const answer = parseAnswer(answerText)
  const text = answer === null ? answerText : textValues(answer).join(' ')
  return { ...check, ...marker(value, { answer, text }) }
}

export function checkLabel(type) {
  return CHECK_LABELS[type] ?? type
}
