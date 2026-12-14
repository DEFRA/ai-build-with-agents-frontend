import { AGENTS, FAMILIES, LEVELS } from '../data.js'
import { html } from '../../common/html.js'
import { formatMoney } from '../../common/format.js'
import { levelById, levelLabel } from '../levels.js'
import { levelOf } from '../session.js'

function modelDescription(agent) {
  if (!agent.model) return 'rule-based'
  return `${agent.model} · ${agent.modelRole === 'checker' ? 'separate checking model' : 'builder model'}`
}

export function registerView(session) {
  return html`<h2 class="govuk-heading-l">Agent register</h2>
    <p class="govuk-body-s">
      Every agent is registered at creation with a sponsor, an autonomy level, a
      version and evaluation scores. Promotion is a recorded, reversible
      decision by the sponsor and the assurance lead. Scores are sample figures.
    </p>
    <div class="app-card app-scroll">
      <table class="govuk-table app-table--small">
        <thead class="govuk-table__head">
          <tr class="govuk-table__row">
            ${['Agent', 'Family', 'Register ID', 'Sponsor', 'Level', 'Model', 'Evaluation', 'Spend', 'Change level'].map((heading) => html`<th scope="col" class="govuk-table__header">${heading}</th>`)}
          </tr>
        </thead>
        <tbody class="govuk-table__body">
          ${AGENTS.map((agent) => {
            const family = FAMILIES.find((item) => item.id === agent.family)
            const level = levelOf(session, agent)
            return html`<tr class="govuk-table__row">
              <td class="govuk-table__cell">
                <strong>${agent.name}</strong><br /><span class="govuk-body-s"
                  >v${agent.version}</span
                >
              </td>
              <td class="govuk-table__cell">${family.name}</td>
              <td class="govuk-table__cell">
                <code>${agent.registerId}</code>
              </td>
              <td class="govuk-table__cell">${family.sponsor}</td>
              <td class="govuk-table__cell">
                <strong>${levelLabel(level)}</strong><br /><span
                  class="govuk-body-s"
                  >${levelById(level).description}</span
                >
              </td>
              <td class="govuk-table__cell">${modelDescription(agent)}</td>
              <td class="govuk-table__cell">
                ${(agent.evaluationScore * 100).toFixed(0)}%
              </td>
              <td class="govuk-table__cell">
                ${formatMoney(session.spend.byAgent[agent.id]?.pounds ?? 0)}
              </td>
              <td class="govuk-table__cell">
                ${
                  agent.model
                    ? html`<div class="app-inline-controls">
                        <button
                          type="button"
                          class="govuk-button govuk-button--secondary app-button--small"
                          data-action="change-level"
                          data-key="${agent.id}"
                          data-direction="-1"
                        >
                          Demote<span class="govuk-visually-hidden">
                            ${agent.name}</span
                          ></button
                        ><button
                          type="button"
                          class="govuk-button app-button--small"
                          data-action="change-level"
                          data-key="${agent.id}"
                          data-direction="1"
                        >
                          Promote<span class="govuk-visually-hidden">
                            ${agent.name}</span
                          >
                        </button>
                      </div>`
                    : ''
                }
              </td>
            </tr>`
          })}
        </tbody>
      </table>
    </div>
    <div class="govuk-grid-row">
      <div class="govuk-grid-column-one-half">
        <div class="app-card">
          <h3 class="govuk-heading-m">The autonomy ladder</h3>
          <dl class="govuk-summary-list">
            ${LEVELS.map(
              (level) =>
                html`<div class="govuk-summary-list__row">
                  <dt class="govuk-summary-list__key">
                    ${levelLabel(level.id)}
                  </dt>
                  <dd class="govuk-summary-list__value">
                    ${level.description}
                  </dd>
                </div>`
            )}
          </dl>
          <p class="govuk-body-s">
            Try it: demote the developer to L0 and it can't write to the
            repository; promote it to L3 and it merges within bounds once the
            checker passes.
          </p>
        </div>
      </div>
      <div class="govuk-grid-column-one-half">
        <div class="app-card">
          <h3 class="govuk-heading-m">Evaluation cases from people</h3>
          ${
            session.evaluationCases.length
              ? html`<ul class="govuk-list govuk-body-s">
                  ${session.evaluationCases.map((item) => html`<li><strong>${item.from}:</strong> ${item.note}</li>`)}
                </ul>`
              : html`<p class="govuk-body-s">
                  When you iterate at a gate or take the seat, the feedback
                  gatherer turns it into a test case for the shared test
                  library.
                </p>`
          }
        </div>
      </div>
    </div>`
}
