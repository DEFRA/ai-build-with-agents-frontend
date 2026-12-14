import {
  DATA_CLASSIFICATIONS,
  DEFAULT_STOP_CRITERIA,
  FAMILIES,
  AGENTS,
  PACES,
  SAMPLE_MISSION
} from '../data.js'
import { html } from '../../common/html.js'
import { formatLongDate } from '../../common/format.js'
import { stopDateFrom } from '../runner.js'

const WHAT_HAPPENS = [
  ['Framing', 'The product lead writes the brief. You approve it.'],
  ['Discovery', 'User needs, policy conditions and the journey.'],
  [
    'Alpha',
    'Rules as code, a prototype, content, architecture, threats, accessibility.'
  ],
  [
    'Beta',
    'Code is written, checked by a separate agent, attacked, then merged by a person.'
  ],
  [
    'Assessment',
    'A mock assessment against all 15 points. You scale, iterate or bin.'
  ]
]

const BUDGETS = [
  { value: '0.2', label: '£0.20 (shows the budget controls)' },
  { value: '0.5', label: '£0.50', selected: true },
  { value: '2', label: '£2.00' }
]

export function squadPanels() {
  return html`<div class="app-squad">
    ${FAMILIES.map(
      (family) =>
        html`<div class="app-squad__family app-family--${family.id}">
          <h3 class="govuk-heading-s govuk-!-margin-bottom-1">
            ${family.name}
          </h3>
          <p class="govuk-body-s">
            Sponsor: ${family.sponsor}<br />${family.description}
          </p>
          <ul class="app-tag-list">
            ${AGENTS.filter((agent) => agent.family === family.id).map((agent) => html`<li><strong class="govuk-tag govuk-tag--grey">${agent.name}</strong></li>`)}
          </ul>
        </div>`
    )}
  </div>`
}

function field(id, label, control, hint = '') {
  return html`<div class="govuk-form-group">
    <label class="govuk-label" for="${id}">${label}</label>
    ${hint ? html`<div class="govuk-hint" id="${id}-hint">${hint}</div>` : ''}
    ${control}
  </div>`
}

function select(id, options, hint = false) {
  return html`<select
    class="govuk-select"
    id="${id}"
    name="${id}"
    ${hint ? html`aria-describedby="${id}-hint"` : ''}
  >
    ${options.map((option) => html`<option value="${option.value}" ${option.selected ? 'selected' : ''}>${option.label}</option>`)}
  </select>`
}

export function startForm(session) {
  const stopDate = formatLongDate(stopDateFrom(session.clock.today()))
  return html`<form class="app-start-form" data-form="start" novalidate>
    <div class="govuk-button-group">
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="preset"
        data-key="hedgerow"
      >
        Hedgerow funding
      </button>
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="preset"
        data-key="injection"
      >
        Evidence with a hidden instruction
      </button>
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="preset"
        data-key="red-line"
      >
        Breaks a red line
      </button>
    </div>
    ${field(
      'pace',
      'Pace',
      select(
        'pace',
        PACES.map((pace) => ({
          value: pace.id,
          label: pace.label,
          selected: pace.id === session.pace
        }))
      )
    )}
    ${field('title', 'Mission title', html`<input class="govuk-input" id="title" name="title" type="text" value="${SAMPLE_MISSION.title}" />`)}
    ${field('problem', 'Problem', html`<textarea class="govuk-textarea" id="problem" name="problem" rows="3">${SAMPLE_MISSION.problem}</textarea>`)}
    ${field('users', 'Users', html`<input class="govuk-input" id="users" name="users" type="text" value="${SAMPLE_MISSION.users}" />`)}
    ${field('policy', 'Policy intent', html`<textarea class="govuk-textarea" id="policy" name="policy" rows="3">${SAMPLE_MISSION.policy}</textarea>`)}
    ${field(
      'classification',
      'What data does it involve?',
      select(
        'classification',
        Object.entries(DATA_CLASSIFICATIONS).map(([value, label]) => ({
          value,
          label,
          selected: value === 'official'
        })),
        true
      ),
      'This decides where models may run. Red lines are checked before the mission starts.'
    )}
    ${field('evidence', 'Supporting evidence (untrusted)', html`<textarea class="govuk-textarea" id="evidence" name="evidence" rows="3" aria-describedby="evidence-hint" placeholder="Paste research notes, survey comments or call logs"></textarea>`, "Only the user researcher reads this, as data. It can't call tools.")}
    ${field('budget', 'Budget', select('budget', BUDGETS))}
    ${field(
      'role',
      'Your role',
      select(
        'role',
        FAMILIES.map((family) => ({
          value: family.sponsor,
          label: family.sponsor,
          selected: family.sponsor === session.role
        }))
      )
    )}
    ${field('stopDate', 'Stop date', html`<input class="govuk-input govuk-input--width-20" id="stopDate" name="stopDate" type="text" value="${stopDate}" />`)}
    ${field('stopCriteria', 'When to stop (written before work starts)', html`<textarea class="govuk-textarea" id="stopCriteria" name="stopCriteria" rows="3">${DEFAULT_STOP_CRITERIA}</textarea>`)}
    <button type="submit" class="govuk-button">Start mission</button>
  </form>`
}

export function startView(session) {
  const refused = session.status === 'refused'
  const refusal = session.log.records.find(
    (entry) => entry.type === 'mission.refused'
  )
  return html`<h2 class="govuk-heading-xl">
      Watch a squad of AI agents build a public service
    </h2>
    <p class="govuk-body-l">
      Five agent families, each sponsored by a person, take a problem from
      discovery to a tested prototype. You approve every stage. Every step is
      checked by the platform, written to a tamper-evident record, costed, and
      can be stopped.
    </p>
    <div class="app-inline-controls govuk-!-margin-bottom-6">
      <button
        type="button"
        class="govuk-button govuk-button--start govuk-!-margin-bottom-0"
        data-action="watch"
      >
        Watch a mission
      </button>
      <p class="govuk-body govuk-!-margin-bottom-0">
        About 3 minutes, using a scripted example: a checker for hedgerow
        funding. You'll make 5 decisions along the way.
      </p>
    </div>
    ${
      refused
        ? html`<div
            class="govuk-error-summary"
            data-module="govuk-error-summary"
          >
            <div role="alert">
              <h2 class="govuk-error-summary__title">
                The gateway refused the last mission.
              </h2>
              <div class="govuk-error-summary__body">
                <p class="govuk-body">${refusal?.summary ?? ''}</p>
              </div>
            </div>
          </div>`
        : ''
    }
    <div class="app-card">
      <h2 class="govuk-heading-m">The squad</h2>
      <p class="govuk-body-s">
        Each family has a person who sponsors it. Every builder has a checker:
        the Oversight family never builds.
      </p>
      ${squadPanels()}
    </div>
    <h2 class="govuk-heading-m">What happens</h2>
    <ol class="app-how">
      ${WHAT_HAPPENS.map(([phase, text]) => html`<li><strong>${phase}</strong> ${text}</li>`)}
    </ol>
    <details class="govuk-details" ${refused ? 'open' : ''}>
      <summary class="govuk-details__summary">
        <span class="govuk-details__summary-text">Set up your own problem</span>
      </summary>
      <div class="govuk-details__text">${startForm(session)}</div>
    </details>`
}
