import { AGENTS, FAMILIES } from '../data.js'
import { html } from '../../common/html.js'
import { clipText, formatMoney } from '../../common/format.js'
import { summariseStep } from '../summaries.js'
import { levelById, levelLabel } from '../levels.js'
import { levelOf, stepById } from '../session.js'
import { narrationPanel } from './narration.js'
import { AGENT_STATUS_LABELS } from './shared.js'

function agentPanel(session, agent) {
  const status = session.agentStatus[agent.id]
  const stopped =
    session.killSwitches.agent[agent.id] ||
    session.killSwitches.family[agent.family]
  const lastStep =
    session.lastStepByAgent[agent.id] &&
    stepById(session.lastStepByAgent[agent.id])
  const spent = session.spend.byAgent[agent.id]?.pounds ?? 0
  let statusText = AGENT_STATUS_LABELS[status] ?? status
  if (stopped) statusText = 'Stopped by the kill switch'
  else if (status === 'thinking' && lastStep) {
    statusText = `Working: ${lastStep.activity}`
  }
  const model = agent.model
    ? `${agent.model} model${agent.modelRole === 'checker' ? ' · separate checking model' : ''}`
    : 'rule-based, no AI model'
  const level = levelOf(session, agent)
  return html`<div
    class="app-agent app-agent--${status} ${stopped ? 'app-agent--stopped' : ''}"
  >
    <div class="app-agent__name">${agent.name}</div>
    <div
      class="govuk-body-s govuk-!-margin-bottom-1"
      title="Autonomy: ${levelById(level).description}"
    >
      ${levelLabel(level)} · ${model} · ${formatMoney(spent)}
    </div>
    <div class="app-agent__status">${statusText}</div>
    ${lastStep && session.artefacts[lastStep.id] && status !== 'thinking' ? html`<p class="govuk-body-s govuk-!-margin-bottom-1">${lastStep.title}: ${summariseStep(lastStep.id, session.artefacts[lastStep.id].data)}</p>` : ''}
    ${
      agent.model
        ? html`<details
              class="govuk-details govuk-!-margin-bottom-1"
              data-raw-output="${agent.id}"
              ${session.openRawOutput?.[agent.id] ? 'open' : ''}
            >
              <summary class="govuk-details__summary">
                <span class="govuk-details__summary-text">Raw output</span>
              </summary>
              <pre class="app-code">
${clipText((session.liveText[agent.id] ?? '').slice(-420), 430)}</pre>
            </details>
            <button
              type="button"
              class="govuk-button app-button--small ${session.killSwitches.agent[agent.id] ? '' : 'govuk-button--secondary'}"
              data-action="kill"
              data-scope="agent"
              data-key="${agent.id}"
            >
              ${session.killSwitches.agent[agent.id] ? 'Restart' : 'Stop agent'}
            </button>`
        : ''
    }
  </div>`
}

export function teamView(session) {
  return html`<div class="app-card__header">
      <h2 class="govuk-heading-l govuk-!-margin-bottom-0">Team room</h2>
      <p class="govuk-body-s govuk-!-margin-bottom-0">
        Every agent, what it's doing, and its own stop button. The kill switch
        sits outside the agents.
      </p>
    </div>
    ${session.mission ? narrationPanel(session) : ''}
    <div class="app-team">
      ${FAMILIES.map(
        (family) =>
          html`<div class="app-team__family app-family--${family.id}">
            <h3 class="govuk-heading-s">
              ${family.name}
              <span class="govuk-body-s">· ${family.sponsor}</span>
            </h3>
            <button
              type="button"
              class="govuk-button app-button--small ${session.killSwitches.family[family.id] ? '' : 'govuk-button--secondary'}"
              data-action="kill"
              data-scope="family"
              data-key="${family.id}"
            >
              ${session.killSwitches.family[family.id] ? 'Family stopped: restart' : 'Stop family'}
            </button>
            ${AGENTS.filter((agent) => agent.family === family.id).map((agent) => agentPanel(session, agent))}
          </div>`
      )}
    </div>`
}
