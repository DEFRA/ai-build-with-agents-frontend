import {
  DATA_CLASSIFICATIONS,
  PHASES,
  STEPS,
  STORY_RECORD_TYPES
} from '../data.js'
import { html } from '../../common/html.js'
import {
  formatElapsed,
  formatMoney,
  formatSeconds
} from '../../common/format.js'
import { runRuleTests } from '../rules-engine.js'
import { ratingCounts, summariseStep } from '../summaries.js'
import { agentById, isRunning } from '../session.js'
import { startView } from './start-view.js'
import { narrationPanel } from './narration.js'
import { tryThisCard } from './try-this.js'
import { budgetBar, familyClass } from './shared.js'

const STORY_TYPES = new Set(STORY_RECORD_TYPES)

export function isStoryRecord(record) {
  return (
    STORY_TYPES.has(record.type) ||
    (record.type === 'gateway.decision' && record.data.decision === 'deny') ||
    (record.type === 'oversight.note' && /fatigue/i.test(record.summary))
  )
}

const CARD_LINES = {
  queued: 'Queued',
  blocked: 'Blocked by the gateway',
  stopped: 'Stopped by the kill switch',
  failed: 'Failed',
  skipped: 'Skipped: an input is missing'
}

function cardLine(session, step) {
  const status = session.stepStatus[step.id]
  if (status === 'working') {
    return step.isMerge ? 'Waiting for a person' : 'Working…'
  }
  if (status === 'done') {
    return step.isMerge
      ? (session.merge?.how ?? 'Merged')
      : summariseStep(step.id, session.artefacts[step.id]?.data)
  }
  return CARD_LINES[status] ?? 'Not started'
}

/** Inputs of the steps working now, so their cards can be linked. */
export function activeInputs(session) {
  const inputs = new Set()
  for (const step of STEPS) {
    if (session.stepStatus[step.id] !== 'working') continue
    const sources = step.isMerge ? ['build', 'check'] : step.inputs
    sources
      .filter((id) => session.artefacts[id])
      .forEach((id) => inputs.add(id))
  }
  return inputs
}

function stepCard(session, step, highlighted) {
  const agent = agentById(step.agent)
  const status = session.stepStatus[step.id] ?? 'none'
  return html`<div
    class="app-step ${familyClass(agent.family)} app-step--${status} ${highlighted.has(step.id) ? 'app-step--source' : ''}"
    id="app-step-${step.id}"
  >
    <div class="app-step__title">
      ${step.isMerge ? 'Merge pull request #1' : step.title}
    </div>
    <div class="app-step__agent">
      ${step.isMerge ? 'Person or developer, by autonomy level' : agent.name}
    </div>
    <div class="app-step__status">${cardLine(session, step)}</div>
  </div>`
}

function gateLabel(session, phase) {
  const gate = session.gateStatus[phase.id] ?? { state: 'pending' }
  const name = phase.gate.split('·')[0].trim()
  const labels = {
    waiting: `${name}: waiting for you`,
    approve: `${name}: approved by you in ${formatSeconds(gate.milliseconds ?? 0)} s`,
    iterate: `${name}: sent back`,
    stop: `${name}: stopped`
  }
  return html`<div class="app-gate app-gate--${gate.state}">
    ${labels[gate.state] ?? name}
  </div>`
}

function handover(session) {
  const tests = runRuleTests(session.artefacts.rules?.data)
  const { spend } = session
  return html`<div
    class="govuk-notification-banner govuk-notification-banner--success"
    role="region"
    aria-labelledby="app-handover-title"
  >
    <div class="govuk-notification-banner__header">
      <h2 class="govuk-notification-banner__title" id="app-handover-title">
        Success
      </h2>
    </div>
    <div class="govuk-notification-banner__content">
      <h3 class="govuk-notification-banner__heading">Handover pack ready</h3>
      <p class="govuk-body">
        ${Object.keys(session.artefacts).length} artefacts in the mission
        repository · rule tests ${tests.filter((test) => test.pass).length} of
        ${tests.length} pass · merge: ${session.merge?.how ?? 'not merged'} ·
        assessment ${ratingCounts(session.artefacts.assess?.data)} ·
        ${formatMoney(spend.pounds)}, ${spend.carbonGrams.toFixed(1)} g CO2e,
        ${spend.waterMl.toFixed(0)} ml water · ${session.log.records.length}
        audit records, chain head ${session.log.head.slice(0, 12)}…
      </p>
      <div class="govuk-button-group">
        <a
          class="govuk-button govuk-button--secondary app-button--small"
          href="#prototype"
          >Try the prototype</a
        >
        <a
          class="govuk-button govuk-button--secondary app-button--small"
          href="#audit"
          >Replay the mission</a
        >
        <button
          type="button"
          class="govuk-button govuk-button--secondary app-button--small"
          data-action="copy-handover"
        >
          Copy handover summary
        </button>
      </div>
    </div>
  </div>`
}

function lanes(session) {
  const highlighted = activeInputs(session)
  const current = PHASES.findIndex((phase) => phase.id === session.phase)
  return html`<div class="app-lanes-wrap app-scroll">
      <div class="app-lanes" data-lanes>
        <svg class="app-lanes__links" data-links aria-hidden="true"></svg>
        ${PHASES.map(
          (phase, index) =>
            html`<div
              class="app-lane ${isRunning(session) && index === current ? 'app-lane--current' : ''}"
            >
              <h3 class="govuk-heading-s">${index + 1}. ${phase.name}</h3>
              ${STEPS.filter((step) => step.phase === phase.id).map((step) => stepCard(session, step, highlighted))}
              ${gateLabel(session, phase)}
            </div>`
        )}
      </div>
    </div>
    <p class="govuk-body-s">
      Lines show handoffs: when an agent starts, the work it picks up from other
      agents lights up.
    </p>`
}

function whatHappened(session) {
  const { records } = session.log
  const shown = session.showAllRecords ? records : records.filter(isStoryRecord)
  const decisions = records.filter((entry) => entry.type === 'gateway.decision')
  const allowed = decisions.filter(
    (entry) => entry.data.decision === 'allow'
  ).length
  const refused = decisions.length - allowed
  const calls = records.filter((entry) => entry.type === 'model.call').length
  return html`<div class="app-card">
    <div class="app-card__header">
      <h2 class="govuk-heading-m govuk-!-margin-bottom-0">What's happened</h2>
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="show-all-records"
      >
        ${session.showAllRecords ? 'Show the story only' : `Show every record (${records.length})`}
      </button>
    </div>
    <p class="govuk-body-s">
      Behind the scenes: <strong>${allowed}</strong> gateway checks passed ·
      <strong>${refused}</strong> refused · <strong>${calls}</strong> model
      calls · all in the <a class="govuk-link" href="#audit">audit record</a>.
    </p>
    <ul class="app-feed" data-feed>
      ${shown
        .slice(-120)
        .reverse()
        .map(
          (entry) =>
            html`<li>
              <span class="app-feed__time">${formatElapsed(entry.t)}</span>
              <strong>${entry.actor.name}</strong> · ${entry.summary}
            </li>`
        )}
    </ul>
  </div>`
}

function meters(session) {
  const { spend, mission } = session
  return html`<div class="app-card">
    <h2 class="govuk-heading-m">Meters</h2>
    <dl class="app-meters">
      <div>
        <dt>${formatMoney(spend.pounds)}</dt>
        <dd>of ${formatMoney(mission.budget)} budget</dd>
      </div>
      <div>
        <dt>${spend.tokens.toLocaleString('en-GB')}</dt>
        <dd>tokens (estimated)</dd>
      </div>
      <div>
        <dt>${spend.carbonGrams.toFixed(1)} g</dt>
        <dd>carbon (CO2e)</dd>
      </div>
      <div>
        <dt>${spend.waterMl.toFixed(0)} ml</dt>
        <dd>water</dd>
      </div>
    </dl>
    ${budgetBar(spend.pounds, mission.budget)}
  </div>`
}

function alertsCard(session) {
  if (!session.alerts.length) return ''
  return html`<div class="app-card">
    <h2 class="govuk-heading-m">Alerts</h2>
    <ul class="govuk-list govuk-body-s">
      ${session.alerts.slice(0, 5).map((alert) => html`<li>${formatElapsed(alert.at)} ${alert.text}</li>`)}
    </ul>
  </div>`
}

export function missionView(session) {
  const { mission } = session
  if (!mission || session.status === 'refused') return startView(session)
  return html`<div class="app-card__header">
      <div>
        <h2 class="govuk-heading-l govuk-!-margin-bottom-1">
          ${mission.title}
        </h2>
        <p class="govuk-body-s">
          Scripted example · ${DATA_CLASSIFICATIONS[mission.classification]} ·
          sponsor: ${mission.sponsor} · stop date ${mission.stopDate}
        </p>
      </div>
      ${isRunning(session) ? '' : html`<button type="button" class="govuk-button govuk-button--secondary" data-action="new-mission">New mission</button>`}
    </div>
    ${narrationPanel(session)}
    ${session.status === 'complete' ? handover(session) : ''} ${lanes(session)}
    <div class="govuk-grid-row">
      <div class="govuk-grid-column-one-half">${whatHappened(session)}</div>
      <div class="govuk-grid-column-one-half">
        ${meters(session)} ${tryThisCard(session)} ${alertsCard(session)}
      </div>
    </div>`
}
