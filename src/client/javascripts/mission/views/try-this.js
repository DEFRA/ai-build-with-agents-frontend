import { TRY_THIS } from '../data.js'
import { html } from '../../common/html.js'
import { isRunning } from '../session.js'

const AVAILABLE = {
  stop: (session) => isRunning(session),
  proto: (session) => Boolean(session.artefacts.rules),
  tamper: (session) => session.log.records.length > 2,
  replay: (session) => session.log.records.length > 2
}

export function isTryAvailable(session, id) {
  return (AVAILABLE[id] ?? (() => true))(session)
}

export function tryThisCard(session) {
  return html`<div class="app-card">
    <h2 class="govuk-heading-m">Try this</h2>
    <p class="govuk-body-s">Each one shows a control working.</p>
    <ul class="govuk-list app-try-list">
      ${TRY_THIS.map(
        (item) =>
          html`<li class="app-try-list__item">
            <span
              ><strong>${item.title}</strong><br /><span class="govuk-body-s"
                >${item.why}</span
              ></span
            >
            ${
              session.tried[item.id]
                ? html`<strong class="govuk-tag govuk-tag--green">Done</strong>`
                : html`<button
                    type="button"
                    class="govuk-button govuk-button--secondary app-button--small"
                    data-action="try"
                    data-key="${item.id}"
                    ${isTryAvailable(session, item.id) ? '' : 'disabled'}
                  >
                    Try it
                  </button>`
            }
          </li>`
      )}
    </ul>
  </div>`
}
