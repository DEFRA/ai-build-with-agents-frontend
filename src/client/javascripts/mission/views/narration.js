import { PACES, PHASES } from '../data.js'
import { html } from '../../common/html.js'
import { capitaliseFirst } from '../../common/format.js'
import { isRunning } from '../session.js'

export function statusText(session) {
  const phase = PHASES.find((item) => item.id === session.phase)
  if (isRunning(session)) {
    if (session.paused) {
      return 'Paused' + (session.pauseReason ? ` · ${session.pauseReason}` : '')
    }
    return `Running · ${phase?.name ?? ''}`
  }
  if (session.status === 'complete') return 'Complete · handover ready'
  return capitaliseFirst(session.status)
}

export function narrationPanel(session) {
  const running = isRunning(session)
  const phase = PHASES.find((item) => item.id === session.phase)
  let label = statusText(session)
  if (session.status === 'complete') label = 'Done'
  else if (running) {
    label = session.paused ? 'Paused' : (phase?.name ?? 'Starting')
  }
  let tone = 'stop'
  if (running && !session.paused) tone = session.narration.tone
  else if (session.status === 'complete') tone = 'done'
  else if (running) tone = 'wait'
  return html`<div
    class="app-narration ${tone ? 'app-narration--' + tone : ''}"
  >
    <strong class="govuk-tag govuk-tag--grey">${label}</strong>
    <p class="govuk-body govuk-!-margin-bottom-2" aria-live="polite">
      ${session.narration.text}
    </p>
    ${
      running
        ? html`<div class="app-inline-controls">
            <span class="govuk-body-s govuk-!-margin-bottom-0">Pace</span>
            ${PACES.map(
              (pace) =>
                html`<button
                  type="button"
                  class="govuk-button app-button--small ${session.pace === pace.id ? '' : 'govuk-button--secondary'}"
                  data-action="pace"
                  data-key="${pace.id}"
                  aria-pressed="${session.pace === pace.id}"
                >
                  ${pace.label}
                </button>`
            )}
            <button
              type="button"
              class="govuk-button govuk-button--secondary app-button--small"
              data-action="pause"
            >
              ${session.paused ? 'Resume' : 'Pause'}
            </button>
          </div>`
        : ''
    }
  </div>`
}
