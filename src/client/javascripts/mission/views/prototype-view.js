import { html } from '../../common/html.js'
import { evaluateRules, runRuleTests } from '../rules-engine.js'
import { emptyState } from './shared.js'

const YES_NO = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' }
]
export const LENGTH_LIMITS = { min: 1, max: 100000 }

/** The prototype's pages, built from the rules, the design and the content. */
export function prototypeModel(session) {
  const rules = session.artefacts.rules?.data
  if (!rules) return null
  const design = session.artefacts.design?.data ?? {}
  const content = session.artefacts.content?.data ?? {}
  const pages = (rules.fields ?? []).map((field) => {
    const designed =
      (design.pages ?? []).find((page) => page.field === field.id) ?? {}
    const edited =
      (content.edits ?? []).find((edit) => edit.field === field.id) ?? {}
    const message =
      (content.error_messages ?? []).find((item) => item.field === field.id) ??
      {}
    const options = (field.options ?? []).map((option) =>
      typeof option === 'object'
        ? {
            value: String(option.value),
            label: option.label ?? String(option.value)
          }
        : { value: String(option).toLowerCase(), label: String(option) }
    )
    return {
      id: field.id,
      type: field.type === 'number' ? 'number' : 'radios',
      options: field.type !== 'number' && !options.length ? YES_NO : options,
      heading: edited.heading || designed.heading || field.question || field.id,
      hint: edited.hint || designed.hint || '',
      error: message.message || 'Answer this question'
    }
  })
  return {
    name: design.service_name || session.mission.title,
    pages,
    rules: rules.rules ?? [],
    eligible: design.eligible ?? { heading: 'You may be eligible', body: '' },
    notEligible: design.not_eligible ?? {
      heading: "You're unlikely to be eligible"
    }
  }
}

/** Reads one answer, or null if it isn't acceptable. */
export function acceptAnswer(page, value) {
  if (page.type !== 'number') return value ?? null
  const trimmed = String(value ?? '').trim()
  const number = Number(trimmed)
  if (
    trimmed === '' ||
    Number.isNaN(number) ||
    number < LENGTH_LIMITS.min ||
    number > LENGTH_LIMITS.max
  ) {
    return null
  }
  return number
}

function startPage(model) {
  return html`<h3 class="govuk-heading-l">${model.name}</h3>
    <p class="govuk-body">
      Use this service to check if you might get funding. It takes about 5
      minutes.
    </p>
    <p class="govuk-body">You'll be asked ${model.pages.length} questions.</p>
    <button
      type="button"
      class="govuk-button govuk-button--start"
      data-action="prototype-start"
    >
      Start now
    </button>`
}

function questionPage(page, state) {
  const value = state.answers[page.id]
  const error = state.hasError
  const control =
    page.type === 'number'
      ? html`<div class="govuk-input__wrapper">
          <input
            class="govuk-input govuk-input--width-5 ${error ? 'govuk-input--error' : ''}"
            id="app-prototype-answer"
            name="answer"
            type="text"
            inputmode="numeric"
            value="${value ?? ''}"
            ${page.hint ? html`aria-describedby="app-prototype-hint"` : ''}
          />
          <div class="govuk-input__suffix" aria-hidden="true">metres</div>
        </div>`
      : html`<div class="govuk-radios" data-module="govuk-radios">
          ${page.options.map(
            (option, index) =>
              html`<div class="govuk-radios__item">
                <input
                  class="govuk-radios__input"
                  id="app-prototype-answer${index ? '-' + index : ''}"
                  name="answer"
                  type="radio"
                  value="${option.value}"
                  ${String(value) === option.value ? 'checked' : ''}
                />
                <label
                  class="govuk-label govuk-radios__label"
                  for="app-prototype-answer${index ? '-' + index : ''}"
                  >${option.label}</label
                >
              </div>`
          )}
        </div>`
  return html`<button
      type="button"
      class="govuk-back-link app-link-button"
      data-action="prototype-back"
    >
      Back
    </button>
    ${
      error
        ? html`<div
            class="govuk-error-summary"
            data-module="govuk-error-summary"
          >
            <div role="alert">
              <h2 class="govuk-error-summary__title">There is a problem</h2>
              <div class="govuk-error-summary__body">
                <ul class="govuk-list govuk-error-summary__list">
                  <li><a href="#app-prototype-answer">${page.error}</a></li>
                </ul>
              </div>
            </div>
          </div>`
        : ''
    }
    <form data-form="prototype" novalidate>
      <div class="govuk-form-group ${error ? 'govuk-form-group--error' : ''}">
        <h3 class="govuk-label-wrapper">
          <label class="govuk-label govuk-label--l" for="app-prototype-answer"
            >${page.heading}</label
          >
        </h3>
        ${page.hint ? html`<div class="govuk-hint" id="app-prototype-hint">${page.hint}</div>` : ''}
        ${error ? html`<p class="govuk-error-message"><span class="govuk-visually-hidden">Error:</span> ${page.error}</p>` : ''}
        ${control}
      </div>
      <button type="submit" class="govuk-button">Continue</button>
    </form>`
}

function resultPage(model, state, rulesVersion) {
  const result = evaluateRules(model.rules, state.answers)
  return html`${
      result.eligible
        ? html`<div class="govuk-panel govuk-panel--confirmation">
              <h3 class="govuk-panel__title">${model.eligible.heading}</h3>
            </div>
            <p class="govuk-body">${model.eligible.body}</p>`
        : html`<h3 class="govuk-heading-l">${model.notEligible.heading}</h3>
            <p class="govuk-body">This is because:</p>
            <ul class="govuk-list govuk-list--bullet">
              ${result.fails.map((rule) => html`<li>${rule.fail_message || rule.description}</li>`)}
            </ul>`
    }
    <div class="govuk-inset-text">
      Checked by the rules-as-code service (rules v${rulesVersion}), not by an
      AI model. ${result.passes.length} of ${model.rules.length} rules passed.
    </div>
    <button
      type="button"
      class="govuk-button govuk-button--secondary"
      data-action="prototype-again"
    >
      Check again
    </button>`
}

export function prototypeView(session) {
  const model = prototypeModel(session)
  if (!model) {
    return emptyState(
      'Prototype',
      'The prototype appears once the Policy family has written the rules (Alpha).'
    )
  }
  const state = session.prototype
  let page = startPage(model)
  if (state.page >= model.pages.length) {
    page = resultPage(model, state, session.artefacts.rules.version)
  } else if (state.page >= 0) {
    page = questionPage(model.pages[state.page], state)
  }
  const tests = runRuleTests(session.artefacts.rules.data)
  return html`<div class="app-card__header">
      <h2 class="govuk-heading-l govuk-!-margin-bottom-0">Prototype</h2>
      <p class="govuk-body-s govuk-!-margin-bottom-0">
        Built from the Policy family's rules, the interaction designer's pages
        and the content designer's words.
      </p>
    </div>
    <div class="govuk-grid-row">
      <div class="govuk-grid-column-one-half">
        <div class="app-prototype">
          <div class="app-prototype__banner">
            Prototype · not a real service
          </div>
          <div class="app-prototype__body">${page}</div>
        </div>
      </div>
      <div class="govuk-grid-column-one-half">
        <div class="app-card">
          <h3 class="govuk-heading-m">Rules as code</h3>
          <p class="govuk-body-s">
            Language is the model's job; rules are code's job. The result page
            runs these rules in code, every time.
          </p>
          <table class="govuk-table">
            <thead class="govuk-table__head">
              <tr class="govuk-table__row">
                <th scope="col" class="govuk-table__header">Rule</th>
                <th scope="col" class="govuk-table__header">Field</th>
                <th scope="col" class="govuk-table__header">Check</th>
              </tr>
            </thead>
            <tbody class="govuk-table__body">
              ${model.rules.map(
                (rule) =>
                  html`<tr class="govuk-table__row">
                    <td class="govuk-table__cell">
                      ${rule.id} ${rule.description}
                    </td>
                    <td class="govuk-table__cell">${rule.field}</td>
                    <td class="govuk-table__cell">
                      ${rule.operator}
                      ${Array.isArray(rule.value) ? rule.value.join(', ') : rule.value}
                    </td>
                  </tr>`
              )}
            </tbody>
          </table>
        </div>
        <div class="app-card">
          <h3 class="govuk-heading-m">Rule tests</h3>
          <table class="govuk-table">
            <thead class="govuk-table__head">
              <tr class="govuk-table__row">
                <th scope="col" class="govuk-table__header">Test</th>
                <th scope="col" class="govuk-table__header">Expected</th>
                <th scope="col" class="govuk-table__header">Result</th>
              </tr>
            </thead>
            <tbody class="govuk-table__body">
              ${tests.map(
                (test) =>
                  html`<tr class="govuk-table__row">
                    <td class="govuk-table__cell">${test.name}</td>
                    <td class="govuk-table__cell">${test.expected}</td>
                    <td class="govuk-table__cell">
                      <strong
                        class="govuk-tag ${test.pass ? 'govuk-tag--green' : 'govuk-tag--red'}"
                        >${test.pass ? 'Pass' : `Fail (${test.result})`}</strong
                      >
                    </td>
                  </tr>`
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>`
}
