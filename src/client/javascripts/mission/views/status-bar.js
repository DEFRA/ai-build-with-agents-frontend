import { html } from '../../common/html.js'
import { formatCountdown, formatMoney } from '../../common/format.js'
import { isRunning } from '../session.js'
import { statusText } from './narration.js'
import { PHASES } from '../data.js'

/**
 * Where the mission is: each phase done, current or still to come.
 */
/** A small bar beside "Spent": amber from 75% of the budget, red from 90%. */
export function spendMeter(spent, budget) {
  const share = Math.min(100, (spent / budget) * 100)
  const level = share >= 90 ? 'danger' : share >= 75 ? 'warning' : 'ok'
  return html`<span
    class="app-spend-meter app-spend-meter--${level}"
    aria-hidden="true"
    ><span class="app-spend-meter__used" data-width="${share.toFixed(1)}"></span
  ></span>`
}

export function phaseProgress(session) {
  const finished = session.status === 'complete' || session.phase === 'handover'
  const currentIndex = PHASES.findIndex((phase) => phase.id === session.phase)
  return html`<ol class="app-phase-progress">
    ${PHASES.map((phase, index) => {
      const state =
        finished || index < currentIndex
          ? 'done'
          : index === currentIndex
            ? 'current'
            : 'to-come'
      const hidden = {
        done: 'done',
        current: 'current phase',
        'to-come': 'to come'
      }[state]
      return html`<li
        class="app-phase-progress__phase app-phase-progress__phase--${state}"
        aria-current="${state === 'current' ? 'step' : 'false'}"
      >
        <span class="app-phase-progress__number">${index + 1}</span>
        ${phase.name}<span class="govuk-visually-hidden"> (${hidden})</span>
      </li>`
    })}
  </ol>`
}

export function statusBar(session) {
  const { mission } = session
  const running = isRunning(session)
  return html`<div class="app-status-bar">
    <strong class="govuk-tag govuk-tag--blue">Scripted example</strong>
    ${
      mission
        ? html`<strong
              class="govuk-body govuk-!-margin-bottom-0 app-status-bar__status"
              >${statusText(session)}</strong
            >
            ${
              running
                ? html`<span class="govuk-body-s govuk-!-margin-bottom-0"
                      >On watch
                      <span data-watch-countdown
                        >${formatCountdown(session.watchUntil - session.clock.now())}</span
                      ></span
                    >
                    <button
                      type="button"
                      class="govuk-button govuk-button--secondary app-button--small"
                      data-action="renew-watch"
                    >
                      I'm still watching
                    </button>`
                : ''
            }
            <span
              class="govuk-body-s govuk-!-margin-bottom-0 app-status-bar__spend"
              >Spent ${spendMeter(session.spend.pounds, mission.budget)}
              ${formatMoney(session.spend.pounds)} of
              ${formatMoney(mission.budget)}</span
            >
            ${running ? html`<button type="button" class="govuk-button govuk-button--warning app-button--small" data-action="kill" data-scope="mission">Stop mission</button>` : ''}
            ${phaseProgress(session)}`
        : ''
    }
  </div>`
}
