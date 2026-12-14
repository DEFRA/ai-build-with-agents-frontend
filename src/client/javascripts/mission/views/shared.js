import { html } from '../../common/html.js'
import { humaniseKey } from '../../common/format.js'

export const AGENT_STATUS_LABELS = {
  idle: 'Idle',
  queued: 'Queued',
  thinking: 'Working',
  done: 'Done',
  blocked: 'Blocked',
  failed: 'Failed',
  stopped: 'Stopped'
}

export function familyClass(familyId) {
  return familyId ? `app-family--${familyId}` : ''
}

export function emptyState(heading, message) {
  return html`<h2 class="govuk-heading-l">${heading}</h2>
    <p class="govuk-body">${message}</p>`
}

export function bulletList(items) {
  if (!items.length) return html`<p class="govuk-body">None.</p>`
  return html`<ul class="govuk-list govuk-list--bullet">
    ${items.map((item) => html`<li>${item}</li>`)}
  </ul>`
}

/** Shows any agent output: text, lists, tables of objects, nested sections. */
export function renderData(value) {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'object') return html`<p class="govuk-body">${value}</p>`
  if (Array.isArray(value)) return renderList(value)
  return Object.entries(value).map(([key, item]) =>
    key === 'code_snippet'
      ? html`<h4 class="govuk-heading-s">Code</h4>
          <pre class="app-code"><code>${item}</code></pre>`
      : html`<h4 class="govuk-heading-s">${humaniseKey(key)}</h4>
          ${renderData(item)}`
  )
}

function renderList(items) {
  if (!items.length) return html`<p class="govuk-body">None</p>`
  if (items.every((item) => typeof item !== 'object')) return bulletList(items)
  const columns = [
    ...new Set(
      items.flatMap((item) =>
        item && typeof item === 'object' ? Object.keys(item) : []
      )
    )
  ].slice(0, 6)
  return html`<div class="app-scroll">
    <table class="govuk-table">
      <thead class="govuk-table__head">
        <tr class="govuk-table__row">
          ${columns.map((column) => html`<th scope="col" class="govuk-table__header">${humaniseKey(column)}</th>`)}
        </tr>
      </thead>
      <tbody class="govuk-table__body">
        ${items.map(
          (item) =>
            html`<tr class="govuk-table__row">
              ${columns.map((column) => html`<td class="govuk-table__cell">${cellText(item?.[column])}</td>`)}
            </tr>`
        )}
      </tbody>
    </table>
  </div>`
}

function cellText(value) {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === 'object'
          ? (item.label ?? item.value ?? JSON.stringify(item))
          : item
      )
      .join(', ')
  }
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([key, item]) => `${key}: ${item}`)
      .join(', ')
  }
  return value
}

export function budgetBar(spent, budget, label) {
  const share = Math.min(100, (spent / budget) * 100)
  const level =
    share >= 90
      ? 'app-budget--danger'
      : share >= 75
        ? 'app-budget--warning'
        : ''
  return html`<div
    class="app-budget ${level}"
    role="img"
    aria-label="${label ?? `Budget used ${share.toFixed(0)}%`}"
  >
    <span class="app-budget__used" data-width="${share.toFixed(1)}"></span>
    ${[50, 75, 90, 100].map((mark) => html`<span class="app-budget__mark app-budget__mark--${mark}" data-label="${mark}%"></span>`)}
  </div>`
}
