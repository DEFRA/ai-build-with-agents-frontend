import { AGENTS, PHASES, SERVICE_STANDARD_POINTS, STEPS } from '../data.js'
import { html } from '../../common/html.js'
import { formatElapsed } from '../../common/format.js'
import { emptyState, familyClass, renderData } from './shared.js'

const RATING_LABELS = { green: 'Green', amber: 'Amber', red: 'Red' }

export function assessmentPanels(assessment) {
  const points = (assessment.points ?? []).slice(0, 15)
  return html`<div class="app-ratings">
      ${points.map((point, index) => {
        const rating = String(point.rating ?? '').toLowerCase()
        const number = Number(point.n) || index + 1
        return html`<div class="app-rating app-rating--${rating}">
          <strong
            >${number}. ${SERVICE_STANDARD_POINTS[number - 1] ?? ''}</strong
          >
          <strong class="app-rating__label"
            >${RATING_LABELS[rating] ?? rating}</strong
          >
          <p class="govuk-body-s govuk-!-margin-bottom-0">${point.evidence}</p>
          ${point.gap ? html`<p class="govuk-body-s govuk-!-margin-bottom-0">Gap: ${point.gap}</p>` : ''}
        </div>`
      })}
    </div>
    ${assessment.summary ? html`<p class="govuk-body"><strong>${assessment.summary}</strong></p>` : ''}`
}

function artefactCard(session, step) {
  const artefact = session.artefacts[step.id]
  const agent = AGENTS.find((item) => item.id === artefact.agent)
  return html`<article
    class="app-card app-artefact ${familyClass(agent.family)}"
  >
    <h4 class="govuk-heading-m govuk-!-margin-bottom-1">${step.title}</h4>
    <p class="govuk-body-s">
      ${agent.name} · v${artefact.version} ·
      ${artefact.isDraft ? 'draft only' : `committed by ${artefact.committedBy}`}
      · ${formatElapsed(artefact.at)}
    </p>
    ${step.id === 'assess' ? assessmentPanels(artefact.data) : renderData(artefact.data)}
    <div class="govuk-button-group">
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="take-seat"
        data-key="${step.id}"
      >
        Take the seat
      </button>
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="rerun"
        data-key="${step.id}"
      >
        Re-run (lab)
      </button>
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="copy-artefact"
        data-key="${step.id}"
      >
        Copy JSON
      </button>
    </div>
  </article>`
}

export function artefactsView(session) {
  if (!Object.keys(session.artefacts).length) {
    return emptyState(
      'Artefacts',
      'Nothing in the mission repository yet. Start a mission.'
    )
  }
  return html`<h2 class="govuk-heading-l">Artefacts</h2>
    <p class="govuk-body-s">
      Everything lives in the mission repository as code. Each shows who made
      it, which version, and whether a person was in the seat.
    </p>
    ${PHASES.map((phase) => {
      const steps = STEPS.filter(
        (step) => step.phase === phase.id && session.artefacts[step.id]
      )
      return steps.length
        ? html`<h3 class="govuk-heading-m">${phase.name}</h3>
            ${steps.map((step) => artefactCard(session, step))}`
        : ''
    })}`
}
