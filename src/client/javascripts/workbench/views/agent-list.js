import { PROFESSIONS, SQUAD } from '../data.js'
import { activeTestCount } from '../evidence.js'
import { html } from '../../common/html.js'
import { formatPercent, plural } from '../../common/format.js'
import { levelTag } from './shared.js'

const TOUR_AGENT = 'content-designer'

function flags(tour) {
  const flagged = []
  if (tour.promotion) {
    flagged.push(
      html`<strong class="govuk-tag govuk-tag--blue"
        >Waiting for approval</strong
      >`
    )
  }
  if (tour.hasChanges) {
    flagged.push(
      html`<strong class="govuk-tag govuk-tag--yellow"
        >Unpublished changes</strong
      >`
    )
  }
  const run = tour.runs.filter((item) => item.status === 'done').at(-1)
  if (run && run.passed < run.total) {
    flagged.push(
      html`<strong class="govuk-tag govuk-tag--red"
        >${run.passed} of ${run.total} passed</strong
      >`
    )
  }
  return flagged
}

function entry(tour, agent, selected) {
  const isTourAgent = agent.id === TOUR_AGENT
  const tests = isTourAgent ? activeTestCount(tour) : 0
  const run = isTourAgent
    ? tour.runs.filter((item) => item.status === 'done').at(-1)
    : null
  const meta = tests
    ? `${plural(tests, 'test')}${run ? ` · last run ${formatPercent(run.passed, run.total)}` : ''}`
    : 'no tests yet'
  return html`<li class="app-agent-list__item">
    <a
      class="govuk-link govuk-link--no-visited-state app-agent-list__link"
      href="#${agent.id}"
      ${selected === agent.id ? html`aria-current="page"` : ''}
    >
      <span class="app-agent-list__name"
        >${agent.name} ${levelTag(isTourAgent ? tour.level : 'L1')}</span
      >
      <span class="govuk-body-s govuk-!-margin-bottom-0"
        >${agent.profession} · ${meta}</span
      >
      ${isTourAgent ? html`<span class="app-agent-list__flags">${flags(tour)}</span>` : ''}
    </a>
  </li>`
}

export function filterSquad(query, profession) {
  const search = query.trim().toLowerCase()
  return SQUAD.filter(
    (agent) =>
      (!profession || agent.profession === profession) &&
      (!search ||
        `${agent.name} ${agent.profession}`.toLowerCase().includes(search))
  )
}

export function agentListItems(tour, filter, selected) {
  const agents = filterSquad(filter.query, filter.profession)
  if (!agents.length) return html`<p class="govuk-body-s">No agents match.</p>`
  return html`<h3 class="govuk-heading-s">The squad</h3>
    <ul class="govuk-list app-agent-list">
      ${agents.map((agent) => entry(tour, agent, selected))}
    </ul>`
}

export function agentListFilters() {
  return html`<div class="govuk-form-group govuk-!-margin-bottom-2">
      <label class="govuk-label govuk-label--s" for="app-agent-search"
        >Find an agent</label
      >
      <input
        class="govuk-input"
        id="app-agent-search"
        type="search"
        data-input="agent-search"
        autocomplete="off"
      />
    </div>
    <div class="govuk-form-group">
      <label class="govuk-label govuk-label--s" for="app-agent-profession"
        >Profession</label
      >
      <select
        class="govuk-select"
        id="app-agent-profession"
        data-input="agent-profession"
      >
        <option value="">All professions</option>
        ${PROFESSIONS.map((profession) => html`<option>${profession}</option>`)}
      </select>
    </div>`
}
