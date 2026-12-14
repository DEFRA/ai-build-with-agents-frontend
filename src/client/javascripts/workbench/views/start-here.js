import { html } from '../../common/html.js'
import { rulesText } from '../evidence.js'
import { stepTracker } from './shared.js'

const STEP_DESCRIPTIONS = [
  ['Write it', 'Brief it as you would a new member of your team.'],
  [
    'Test it',
    'Write the questions it must answer well, and what a good answer looks like. You see the cost before anything runs.'
  ],
  [
    'Publish it',
    "Publishing freezes a numbered version. For the squad's agents, live missions use version 2 onwards."
  ],
  [
    'Promote it',
    'When a published version passes its tests, ask for more autonomy. Two different people must approve: the sponsor and the assurance lead.'
  ]
]

export function startHere() {
  return html`<div class="app-card">
    <h2 class="govuk-heading-m">Start here</h2>
    <p class="govuk-body">
      Open the
      <a class="govuk-link" href="#content-designer">content designer</a> to
      follow one profession improving its agent. Each agent goes through four
      steps, and the page always tells you the next one.
    </p>
    ${stepTracker(-1)}
    <dl class="govuk-summary-list">
      ${STEP_DESCRIPTIONS.map(
        ([term, description]) =>
          html`<div class="govuk-summary-list__row">
            <dt class="govuk-summary-list__key">${term}</dt>
            <dd class="govuk-summary-list__value">${description}</dd>
          </div>`
      )}
    </dl>
    <p class="govuk-body-s">${rulesText()}</p>
  </div>`
}

export function otherAgent(agent) {
  return html`<div class="app-card">
    <h2 class="govuk-heading-m">${agent.name}</h2>
    <p class="govuk-body-s">${agent.profession} · L1 · one of the squad</p>
    <p class="govuk-body">${agent.role}</p>
    <p class="govuk-body">
      This tour follows the content designer.
      <a class="govuk-link" href="#content-designer">Open it</a> to see how a
      profession improves its agent.
    </p>
  </div>`
}
