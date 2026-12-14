import { AGENTS, FAMILIES, MODELS, STEPS } from '../data.js'
import { html } from '../../common/html.js'
import { formatMoney } from '../../common/format.js'
import { budgetBar, emptyState, familyClass } from './shared.js'

const BUDGET_CONTROLS = [
  ['50%', 'Tell the delivery lead and the sponsor'],
  [
    '75%',
    'Warn; move non-critical tasks to cheaper models that still pass the tests'
  ],
  ['90%', 'Pause new work until a sponsor approves, with a reason'],
  [
    '100%',
    'Hard stop at the gateway; only the budget holder can raise it, with two approvals'
  ]
]

/** Spend so far, scaled up to every step that makes something. */
export function forecastSpend(session) {
  const stepsDone = STEPS.filter((step) => session.artefacts[step.id]).length
  const stepsInTotal = STEPS.filter((step) => !step.isMerge).length
  return stepsDone ? (session.spend.pounds / stepsDone) * stepsInTotal : 0
}

function bar(label, value, maximum, text, familyId) {
  return html`<div class="app-bar ${familyClass(familyId)}">
    <span class="app-bar__label">${label}</span>
    <span class="app-bar__track"
      ><span
        class="app-bar__fill"
        data-width="${(maximum ? Math.min(100, (value / maximum) * 100) : 0).toFixed(1)}"
      ></span
    ></span>
    <span class="govuk-body-s govuk-!-margin-bottom-0">${text}</span>
  </div>`
}

export function costView(session) {
  const { mission, spend } = session
  if (!mission) {
    return emptyState('Cost, carbon and water', 'Start a mission to see spend.')
  }
  const largestFamily = Math.max(
    ...Object.values(spend.byFamily).map((totals) => totals.pounds),
    0.0001
  )
  const largestAgent = Math.max(
    ...Object.values(spend.byAgent).map((totals) => totals.pounds),
    0.0001
  )
  return html`<h2 class="govuk-heading-l">Cost, carbon and water</h2>
    <p class="govuk-body-s">
      Budgets are checked at the gateway before every model call. Tokens are
      estimated from text length; rates are illustrative.
    </p>
    <dl class="app-meters app-meters--large">
      <div>
        <dt>${formatMoney(spend.pounds)}</dt>
        <dd>
          spent of ${formatMoney(mission.budget)} · forecast
          ${formatMoney(forecastSpend(session))} to finish
        </dd>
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
    <div class="app-card">
      <h3 class="govuk-heading-m">Budget controls</h3>
      ${budgetBar(spend.pounds, mission.budget)}
      <table class="govuk-table app-table--small">
        <tbody class="govuk-table__body">
          ${BUDGET_CONTROLS.map(
            ([share, action]) =>
              html`<tr class="govuk-table__row">
                <th scope="row" class="govuk-table__header">${share}</th>
                <td class="govuk-table__cell">${action}</td>
              </tr>`
          )}
        </tbody>
      </table>
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="raise-budget"
      >
        Raise the budget
      </button>
    </div>
    <div class="govuk-grid-row">
      <div class="govuk-grid-column-one-half">
        <div class="app-card">
          <h3 class="govuk-heading-m">By family</h3>
          ${FAMILIES.map((family) => bar(family.name, spend.byFamily[family.id]?.pounds ?? 0, largestFamily, formatMoney(spend.byFamily[family.id]?.pounds ?? 0), family.id))}
          <h3 class="govuk-heading-m">By model</h3>
          ${Object.keys(MODELS).map((model) => bar(model, spend.byModel[model]?.pounds ?? 0, largestFamily, formatMoney(spend.byModel[model]?.pounds ?? 0)))}
        </div>
      </div>
      <div class="govuk-grid-column-one-half">
        <div class="app-card">
          <h3 class="govuk-heading-m">By agent</h3>
          ${AGENTS.filter((agent) => agent.model).map((agent) => bar(agent.name, spend.byAgent[agent.id]?.pounds ?? 0, largestAgent, formatMoney(spend.byAgent[agent.id]?.pounds ?? 0), agent.family))}
        </div>
      </div>
    </div>
    <div class="app-card">
      <h3 class="govuk-heading-m">Illustrative rates per 1,000 tokens</h3>
      <table class="govuk-table">
        <thead class="govuk-table__head">
          <tr class="govuk-table__row">
            ${['Defra model name', 'Input', 'Output', 'Carbon', 'Water'].map((heading) => html`<th scope="col" class="govuk-table__header">${heading}</th>`)}
          </tr>
        </thead>
        <tbody class="govuk-table__body">
          ${Object.entries(MODELS).map(
            ([name, rates]) =>
              html`<tr class="govuk-table__row">
                <td class="govuk-table__cell">${name}</td>
                <td class="govuk-table__cell">£${rates.inputPricePer1k}</td>
                <td class="govuk-table__cell">£${rates.outputPricePer1k}</td>
                <td class="govuk-table__cell">${rates.carbonGramsPer1k} g</td>
                <td class="govuk-table__cell">${rates.waterMlPer1k} ml</td>
              </tr>`
          )}
        </tbody>
      </table>
    </div>`
}
