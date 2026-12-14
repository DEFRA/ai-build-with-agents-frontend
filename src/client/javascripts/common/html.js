/**
 * Builds HTML strings safely. Every value placed in an `html` template is
 * escaped unless it is itself the result of `html` or `raw`, so text that
 * people type can never become markup.
 */

const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}

class SafeHtml {
  constructor(value) {
    this.value = value
  }

  toString() {
    return this.value
  }
}

export function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (character) => ESCAPES[character]
  )
}

export function raw(value) {
  return new SafeHtml(String(value ?? ''))
}

function toHtml(value) {
  if (value instanceof SafeHtml) {
    return value.value
  }
  if (Array.isArray(value)) {
    return value.map(toHtml).join('')
  }
  if (value === false || value === null || value === undefined) {
    return ''
  }
  return escapeHtml(value)
}

export function html(strings, ...values) {
  return raw(
    strings.reduce(
      (output, text, index) =>
        output + text + (index < values.length ? toHtml(values[index]) : ''),
      ''
    )
  )
}
