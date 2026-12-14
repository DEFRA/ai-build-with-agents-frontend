/**
 * Formats numbers, times and text the way the design asks for them.
 */

export function formatMoney(pounds) {
  if (pounds > 0 && pounds < 0.001) {
    return 'under £0.001'
  }
  return '£' + (pounds < 1 ? pounds.toFixed(3) : pounds.toFixed(2))
}

export function formatElapsed(milliseconds) {
  const seconds = Math.max(0, milliseconds) / 1000
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${(seconds % 60).toFixed(1).padStart(4, '0')}`
}

export function formatCountdown(milliseconds) {
  const totalSeconds = Math.floor(Math.max(0, milliseconds) / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  return `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`
}

export function formatSeconds(milliseconds) {
  return (milliseconds / 1000).toFixed(1)
}

export function formatPercent(part, whole) {
  return whole ? Math.round((100 * part) / whole) + '%' : '-'
}

export function formatLongDate(date) {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

export function capitaliseFirst(text) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function lowerFirst(text) {
  return text.charAt(0).toLowerCase() + text.slice(1)
}

export function clipText(text, length) {
  return text.length > length ? text.slice(0, length) + ' …' : text
}

export function humaniseKey(key) {
  return capitaliseFirst(key.replace(/_/g, ' '))
}

export function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}
