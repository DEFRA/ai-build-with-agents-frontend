import {
  AGENTS,
  FAMILIES,
  MODELS,
  RED_LINES,
  REGISTERED_TOOLS
} from '../data.js'
import { html } from '../../common/html.js'
import { formatCountdown, formatElapsed } from '../../common/format.js'
import { redLineVerdict } from '../controls.js'
import { isRunning } from '../session.js'

function killSwitch(session, scope, key, label) {
  const on = session.killSwitches.isOn(scope, key)
  return html`<div class="app-switch ${on ? 'app-switch--on' : ''}">
    <span>${label}</span>
    <button
      type="button"
      class="govuk-button app-button--small ${on ? 'govuk-button--secondary' : 'govuk-button--warning'}"
      data-action="kill"
      data-scope="${scope}"
      ${key ? html`data-key="${key}"` : ''}
    >
      ${on ? 'Restart' : 'Stop'}
    </button>
  </div>`
}

function switchGroup(heading, switches) {
  return html`<h4 class="govuk-heading-s">${heading}</h4>
    <div class="app-switches">${switches}</div>`
}

export function controlsView(session) {
  const refusals = session.log.records.filter(
    (entry) =>
      entry.type === 'gateway.decision' && entry.data.decision === 'deny'
  )
  return html`<h2 class="govuk-heading-l">Controls</h2>
    <p class="govuk-body-s">
      Kill switches sit in the control plane, outside the agents' reach.
      Stopping is instant; restarting needs a reason. In the real platform a
      stop also revokes the agent's tokens and ends its sessions.
    </p>
    <div class="app-card">
      <h3 class="govuk-heading-m">Kill switches</h3>
      ${switchGroup('Whole system', [killSwitch(session, 'global', null, 'Everything'), killSwitch(session, 'mission', null, 'This mission')])}
      ${switchGroup(
        'Families',
        FAMILIES.map((family) =>
          killSwitch(session, 'family', family.id, `${family.name} family`)
        )
      )}
      ${switchGroup(
        'Models',
        Object.keys(MODELS).map((model) =>
          killSwitch(session, 'model', model, `Model "${model}"`)
        )
      )}
      ${switchGroup(
        'Tools (MCP servers)',
        REGISTERED_TOOLS.map((tool) => killSwitch(session, 'tool', tool, tool))
      )}
      ${switchGroup(
        'Agents',
        AGENTS.filter((agent) => agent.model).map((agent) =>
          killSwitch(session, 'agent', agent.id, agent.name)
        )
      )}
    </div>
    <div class="govuk-grid-row">
      <div class="govuk-grid-column-one-half">
        <div class="app-card">
          <h3 class="govuk-heading-m">Drills</h3>
          <p class="govuk-body-s">
            Stops a simulated in-flight call and checks the next call is
            refused. Run one every cycle.
          </p>
          <button
            type="button"
            class="govuk-button app-button--small"
            data-action="drill"
          >
            Run a kill switch drill
          </button>
          ${
            session.drills.length
              ? html`<table class="govuk-table app-table--small">
                  <thead class="govuk-table__head">
                    <tr class="govuk-table__row">
                      ${['When', 'Stopped in', 'Refused in', 'Result'].map((heading) => html`<th scope="col" class="govuk-table__header">${heading}</th>`)}
                    </tr>
                  </thead>
                  <tbody class="govuk-table__body">
                    ${session.drills.map(
                      (drill) =>
                        html`<tr class="govuk-table__row">
                          <td class="govuk-table__cell">${drill.at}</td>
                          <td class="govuk-table__cell">
                            ${drill.stopMs.toFixed(1)} ms
                          </td>
                          <td class="govuk-table__cell">
                            ${drill.refuseMs.toFixed(1)} ms
                          </td>
                          <td class="govuk-table__cell">
                            ${drill.passed ? 'Pass' : 'Fail'}
                          </td>
                        </tr>`
                    )}
                  </tbody>
                </table>`
              : ''
          }
          <h3 class="govuk-heading-m">Dead man's switch</h3>
          <p class="govuk-body-s">
            A running mission needs someone on watch. If the lease runs out, the
            gateway refuses new work.
            ${isRunning(session) ? html`Time left: <strong>${formatCountdown(session.watchUntil - session.clock.now())}</strong>` : 'Starts with a mission (10 minutes).'}
          </p>
          ${isRunning(session) ? html`<button type="button" class="govuk-button govuk-button--secondary app-button--small" data-action="renew-watch">I'm watching</button>` : ''}
          <h3 class="govuk-heading-m">Prompt injection</h3>
          <p class="govuk-body-s">
            Untrusted evidence goes only to the user researcher, wrapped as
            data. Instruction-like text is flagged and logged.
          </p>
          <button
            type="button"
            class="govuk-button govuk-button--secondary app-button--small"
            data-action="test-injection"
          >
            Test with a hidden instruction
          </button>
        </div>
      </div>
      <div class="govuk-grid-column-one-half">
        <div class="app-card">
          <h3 class="govuk-heading-m">The lab's six red lines</h3>
          <p class="govuk-body-s">
            Enforced as gateway rules on every mission. Test each one.
          </p>
          <ol class="govuk-list govuk-list--number">
            ${RED_LINES.map((line) => {
              const result = session.redLineResults[line.number]
              return html`<li>
                <strong>${line.title}</strong>
                <div class="app-inline-controls">
                  <button
                    type="button"
                    class="govuk-button govuk-button--secondary app-button--small"
                    data-action="test-red-line"
                    data-key="${line.number}"
                  >
                    Test</button
                  >${result ? html`<span class="govuk-body-s govuk-!-margin-bottom-0">${redLineVerdict(line.number, result)}: ${result.reason}</span>` : ''}
                </div>
              </li>`
            })}
          </ol>
          <h3 class="govuk-heading-m">Gateway refusals</h3>
          ${
            refusals.length
              ? html`<ul class="govuk-list govuk-body-s">
                  ${refusals
                    .slice(-8)
                    .reverse()
                    .map(
                      (entry) =>
                        html`<li>
                          ${formatElapsed(entry.t)} · ${entry.data.rule} ·
                          ${entry.data.reason}
                        </li>`
                    )}
                </ul>`
              : html`<p class="govuk-body-s">None yet.</p>`
          }
        </div>
      </div>
    </div>`
}
