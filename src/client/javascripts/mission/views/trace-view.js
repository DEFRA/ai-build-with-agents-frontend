import { html } from '../../common/html.js'
import { formatElapsed } from '../../common/format.js'
import { spanDepth, spansInTreeOrder } from '../trace.js'
import { emptyState, familyClass } from './shared.js'

const MAX_ROWS = 600

function spanEnd(span, now) {
  return span.end ?? now
}

function spanRow(span, spansById, traceLength, now, selectedId) {
  const start = (span.start / traceLength) * 100
  const width = Math.max(
    0.3,
    ((spanEnd(span, now) - span.start) / traceLength) * 100
  )
  const modifiers = [
    span.status === 'denied' || span.status === 'stopped'
      ? 'app-trace__bar--denied'
      : '',
    span.end === null ? 'app-trace__bar--running' : '',
    span.family === 'kill' ? 'app-trace__bar--kill' : '',
    span.family === 'human' ? 'app-trace__bar--person' : ''
  ].join(' ')
  return html`<li
    class="app-trace__row ${familyClass(span.family)} ${selectedId === span.id ? 'app-trace__row--selected' : ''}"
  >
    <button
      type="button"
      class="app-trace__select"
      data-action="select-span"
      data-key="${span.id}"
      data-indent="${spanDepth(span, spansById)}"
      aria-pressed="${selectedId === span.id}"
    >
      ${span.name}
    </button>
    <span class="app-trace__track"
      ><span
        class="app-trace__bar ${modifiers}"
        data-left="${start.toFixed(2)}"
        data-width="${width.toFixed(2)}"
      ></span
    ></span>
  </li>`
}

function spanDetail(span) {
  if (!span) return html`<p class="govuk-body">Select a span.</p>`
  const duration =
    span.end === null ? '' : `${(span.end - span.start).toFixed(0)} ms`
  return html`<h3 class="govuk-heading-m">${span.name}</h3>
    <p class="govuk-body-s">
      Status: <strong>${span.status}</strong> · ${formatElapsed(span.start)} to
      ${span.end === null ? 'running' : formatElapsed(span.end)} · ${duration}
    </p>
    <p class="govuk-body-s">
      span ${span.id} · parent ${span.parent ?? 'none'}
    </p>
    <dl class="govuk-summary-list govuk-summary-list--no-border">
      ${Object.entries(span.attributes).map(
        ([key, value]) =>
          html`<div class="govuk-summary-list__row">
            <dt class="govuk-summary-list__key">${key}</dt>
            <dd class="govuk-summary-list__value">
              ${typeof value === 'object' ? JSON.stringify(value) : value}
            </dd>
          </div>`
      )}
    </dl>`
}

export function traceView(session) {
  const { spans, traceId } = session.tracer
  if (!spans.length) {
    return emptyState(
      'Trace',
      "No spans yet. Every step writes spans to one trace, in OpenTelemetry's GenAI format."
    )
  }
  const now = session.clock.elapsed()
  const spansById = Object.fromEntries(spans.map((span) => [span.id, span]))
  const traceLength = Math.max(...spans.map((span) => spanEnd(span, now)), 1)
  const selected = spansById[session.selectedSpan]
  return html`<h2 class="govuk-heading-l">Trace</h2>
    <p class="govuk-body-s">
      Trace ID <code>${traceId}</code> · ${spans.length} spans ·
      ${formatElapsed(traceLength)} · one trace from the person to every model
      and tool call. Select a span for its attributes.
    </p>
    <div class="govuk-grid-row">
      <div class="govuk-grid-column-one-half">
        <div class="app-card">
          <ul class="app-trace">
            ${spansInTreeOrder(spans)
              .slice(0, MAX_ROWS)
              .map((span) =>
                spanRow(span, spansById, traceLength, now, session.selectedSpan)
              )}
          </ul>
        </div>
      </div>
      <div class="govuk-grid-column-one-half">
        <div class="app-card">${spanDetail(selected)}</div>
      </div>
    </div>`
}
