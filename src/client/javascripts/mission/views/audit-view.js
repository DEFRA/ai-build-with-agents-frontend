import { AGENTS } from '../data.js'
import { html } from '../../common/html.js'
import { formatElapsed, formatMoney } from '../../common/format.js'
import { stepById } from '../session.js'
import { AGENT_STATUS_LABELS, emptyState } from './shared.js'

const STATUS_FROM_RECORD = {
  'step.start': 'thinking',
  'step.end': 'done',
  'step.blocked': 'blocked',
  'step.failed': 'blocked',
  'step.stopped': 'stopped'
}

/** What the mission looked like just after record `position`. */
export function stateAtRecord(records, position) {
  const agentStatus = Object.fromEntries(
    AGENTS.map((agent) => [agent.id, 'idle'])
  )
  const totals = { pounds: 0, carbonGrams: 0, waterMl: 0 }
  const artefacts = new Set()
  const decisions = []
  let phase = ''
  for (const record of records.slice(0, position + 1)) {
    const agentId = record.data?.step && stepById(record.data.step)?.agent
    if (agentId && STATUS_FROM_RECORD[record.type]) {
      agentStatus[agentId] = STATUS_FROM_RECORD[record.type]
    }
    if (record.type === 'model.call') {
      totals.pounds += record.data.gbp ?? 0
      totals.carbonGrams += record.data.carbon_g ?? 0
      totals.waterMl += record.data.water_ml ?? 0
    }
    if (record.type === 'artefact.commit') {
      artefacts.add(`${record.data.step} v${record.data.version}`)
    }
    if (record.type === 'gate.decision' || record.type === 'approval') {
      decisions.push(record.summary)
    }
    if (record.phase) phase = record.phase
  }
  return { agentStatus, totals, artefacts: [...artefacts], decisions, phase }
}

function verificationResult(result) {
  if (!result) return ''
  const message = result.ok
    ? `Chain intact: all ${result.count} records verify.`
    : `Chain broken at record ${result.at}: ${result.why}.`
  return html`<div
    class="${result.ok ? 'app-result app-result--ok' : 'app-result app-result--error'}"
    role="status"
  >
    ${result.simulated ? html`<strong>Simulation on a copy.</strong> ` : ''}${message}${result.simulated ? ' The real record is unchanged.' : ''}
  </div>`
}

function replay(session, records) {
  const position =
    session.replayPosition === null
      ? records.length - 1
      : Math.min(session.replayPosition, records.length - 1)
  const record = records[position]
  const moment = stateAtRecord(records, position)
  const working = AGENTS.filter(
    (agent) => moment.agentStatus[agent.id] !== 'idle'
  )
  return html`<div class="app-card">
    <h3 class="govuk-heading-m">Replay what happened</h3>
    <p class="govuk-body-s">
      Steps through the stored record exactly as it ran. No model is called.
    </p>
    <div class="app-inline-controls">
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="replay-step"
        data-key="-1"
      >
        Back
      </button>
      <button
        type="button"
        class="govuk-button app-button--small"
        data-action="replay-play"
      >
        ${session.replayTimer ? 'Pause' : 'Play'}
      </button>
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="replay-step"
        data-key="1"
      >
        Forward
      </button>
      <span class="govuk-body-s govuk-!-margin-bottom-0"
        >Record ${position + 1} of ${records.length} ·
        ${formatElapsed(record.t)}</span
      >
    </div>
    <label class="govuk-label govuk-visually-hidden" for="app-replay-position"
      >Replay position</label
    >
    <input
      class="app-range"
      type="range"
      id="app-replay-position"
      data-input="replay-position"
      min="0"
      max="${records.length - 1}"
      value="${position}"
    />
    <div class="govuk-grid-row">
      <div class="govuk-grid-column-one-half">
        <h4 class="govuk-heading-s">At this moment</h4>
        <p class="govuk-body-s">
          Phase: <strong>${moment.phase || '-'}</strong> · spend
          ${formatMoney(moment.totals.pounds)} ·
          ${moment.totals.carbonGrams.toFixed(1)} g CO2e ·
          ${moment.totals.waterMl.toFixed(0)} ml water
        </p>
        <p class="govuk-body-s">
          <strong>Agents working or finished:</strong>
          ${working.map((agent) => `${agent.name} (${AGENT_STATUS_LABELS[moment.agentStatus[agent.id]].toLowerCase()})`).join(', ') || 'none'}
        </p>
        <p class="govuk-body-s">
          <strong>Repository:</strong> ${moment.artefacts.join(', ') || 'empty'}
        </p>
        <p class="govuk-body-s">
          <strong>Decisions so far:</strong>
          ${moment.decisions.slice(-4).join(' · ') || 'none'}
        </p>
      </div>
      <div class="govuk-grid-column-one-half">
        <h4 class="govuk-heading-s">Record ${record.seq}: ${record.type}</h4>
        <p class="govuk-body-s">${record.actor.name} · ${record.summary}</p>
        <pre class="app-code">
${JSON.stringify({ seq: record.seq, ts: record.ts, type: record.type, actor: record.actor, phase: record.phase, span: record.span, data: record.data, prev: record.prev, hash: record.hash }, null, 2)}</pre>
      </div>
    </div>
  </div>`
}

function reruns(session) {
  if (!session.reruns.length) return ''
  return html`<div class="app-card">
    <h3 class="govuk-heading-m">Re-runs to test a fix</h3>
    <p class="govuk-body-s">
      Run in the lab from the recorded prompt. They never replace the original
      record.
    </p>
    ${session.reruns.slice(0, 3).map(
      (rerun) =>
        html`<h4 class="govuk-heading-s">
            ${rerun.title} · model "${rerun.model}" · scripted demo returns the
            recorded output
          </h4>
          <div class="govuk-grid-row">
            <div class="govuk-grid-column-one-half">
              <p class="govuk-body-s"><strong>Original record</strong></p>
              <pre class="app-code">
${JSON.stringify(rerun.original, null, 2)}</pre>
            </div>
            <div class="govuk-grid-column-one-half">
              <p class="govuk-body-s"><strong>Re-run</strong></p>
              <pre class="app-code">
${JSON.stringify(rerun.output, null, 2)}</pre>
            </div>
          </div>`
    )}
  </div>`
}

export function auditView(session) {
  const { records, head } = session.log
  if (!records.length) return emptyState('Audit and replay', 'No records yet.')
  return html`<h2 class="govuk-heading-l">Audit and replay</h2>
    <div class="app-card">
      <div class="app-card__header">
        <div>
          <h3 class="govuk-heading-m govuk-!-margin-bottom-1">
            Tamper-evident record
          </h3>
          <p class="govuk-body-s">
            ${records.length} records · each holds the hash of the one before ·
            head <code>${head.slice(0, 24)}…</code>
          </p>
        </div>
        <div class="govuk-button-group">
          <button
            type="button"
            class="govuk-button app-button--small"
            data-action="verify"
          >
            Verify the chain
          </button>
          <button
            type="button"
            class="govuk-button govuk-button--secondary app-button--small"
            data-action="tamper"
          >
            Simulate tampering
          </button>
          <button
            type="button"
            class="govuk-button govuk-button--secondary app-button--small"
            data-action="copy-audit"
          >
            Copy the audit log
          </button>
        </div>
      </div>
      ${verificationResult(session.verification)}
    </div>
    ${replay(session, records)} ${reruns(session)}
    <div class="app-card">
      <h3 class="govuk-heading-m">All records</h3>
      <div class="app-scroll app-scroll--tall">
        <table class="govuk-table app-table--small">
          <thead class="govuk-table__head">
            <tr class="govuk-table__row">
              ${['#', 'Time', 'Type', 'Who', 'What', 'Hash'].map((heading) => html`<th scope="col" class="govuk-table__header">${heading}</th>`)}
            </tr>
          </thead>
          <tbody class="govuk-table__body">
            ${records
              .slice(-300)
              .reverse()
              .map(
                (record) =>
                  html`<tr class="govuk-table__row">
                    <td class="govuk-table__cell">${record.seq}</td>
                    <td class="govuk-table__cell">
                      ${formatElapsed(record.t)}
                    </td>
                    <td class="govuk-table__cell">${record.type}</td>
                    <td class="govuk-table__cell">${record.actor.name}</td>
                    <td class="govuk-table__cell">${record.summary}</td>
                    <td class="govuk-table__cell">
                      <code>${(record.hash ?? '…').slice(0, 10)}</code>
                    </td>
                  </tr>`
              )}
          </tbody>
        </table>
      </div>
    </div>`
}
