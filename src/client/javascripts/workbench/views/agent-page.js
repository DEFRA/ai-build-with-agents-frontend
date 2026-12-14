import {
  CHECK_LABELS,
  EVIDENCE_RULES,
  PART_TYPES,
  PROFESSIONS,
  QUALITY_BARS,
  TOOL_NAMES,
  WORK_KINDS
} from '../data.js'
import { activeTestCount, evidenceFor, rulesText } from '../evidence.js'
import { nextLevel, LEVEL_ORDER } from '../tour.js'
import { partsFromShape } from '../answer-parts.js'
import { checkLabel } from '../checks.js'
import { html } from '../../common/html.js'
import { formatPercent, plural } from '../../common/format.js'
import { formatTime, levelTag, stepTracker } from './shared.js'

const VALUE_HINTS = {
  contains: 'A word or phrase',
  not_contains: 'A word or phrase',
  max_words: 'For example 150',
  judge: 'Pass if … Fail if …'
}

export function headerSection(tour, step) {
  const { clock } = tour
  const version = tour.publishedVersion
  const showPublish = tour.hasChanges && step.action === 'publish'
  return html`<div class="app-card">
    <h2 class="govuk-heading-l govuk-!-margin-bottom-1">
      ${tour.draft.name} ${levelTag(tour.level)}
    </h2>
    <p class="govuk-body-s">
      ${tour.draft.profession} · version
      ${version}${tour.hasChanges ? ' with unpublished changes' : ''} · one of
      the squad · last changed by ${tour.changedBy}
      ${formatTime(tour.changedAt, clock)}
    </p>
    ${stepTracker(step.current, step.done)}
    <div class="app-next">
      <p class="govuk-body govuk-!-margin-bottom-0">
        <strong>Next:</strong> ${step.text}
      </p>
      ${step.action ? html`<button type="button" class="govuk-button govuk-!-margin-bottom-0" data-action="next" data-key="${step.action}">${step.label}</button>` : ''}
    </div>
    ${
      tour.hasChanges
        ? html`<form
            class="app-publish"
            data-form="publish"
            novalidate
            ${showPublish ? '' : 'hidden'}
          >
            <div class="govuk-form-group">
              <label class="govuk-label" for="app-publish-note"
                >What changed in version ${version + 1}?</label
              >
              <div class="govuk-hint" id="app-publish-note-hint">
                A short note for the version history
              </div>
              <input
                class="govuk-input"
                id="app-publish-note"
                name="note"
                type="text"
                aria-describedby="app-publish-note-hint"
              />
            </div>
            <div
              class="govuk-checkboxes govuk-checkboxes--small govuk-!-margin-bottom-4"
            >
              <div class="govuk-checkboxes__item">
                <input
                  class="govuk-checkboxes__input"
                  id="app-publish-run"
                  name="runAgain"
                  type="checkbox"
                  checked
                /><label
                  class="govuk-label govuk-checkboxes__label"
                  for="app-publish-run"
                  >Run the tests again on the published version</label
                >
              </div>
            </div>
            <button type="submit" class="govuk-button">
              Publish version ${version + 1}
            </button>
          </form>`
        : ''
    }
  </div>`
}

function select(id, name, options, selected) {
  return html`<select class="govuk-select" id="${id}" name="${name}">
    ${options.map(([value, label]) => html`<option value="${value}" ${String(value) === String(selected) ? 'selected' : ''}>${label}</option>`)}
  </select>`
}

export function partRow(part, index) {
  return html`<div class="app-part" data-part>
    <div class="govuk-form-group govuk-!-margin-bottom-2">
      <label class="govuk-label" for="app-part-name-${index}">Part</label
      ><input
        class="govuk-input govuk-input--width-10"
        id="app-part-name-${index}"
        data-part-name
        type="text"
        value="${part.name}"
      />
    </div>
    <div class="govuk-form-group govuk-!-margin-bottom-2">
      <label class="govuk-label" for="app-part-type-${index}">Type</label
      ><select class="govuk-select" id="app-part-type-${index}" data-part-type>
        ${Object.entries(PART_TYPES).map(([value, label]) => html`<option value="${value}" ${value === part.type ? 'selected' : ''}>${label}</option>`)}
      </select>
    </div>
    <div
      class="govuk-form-group govuk-!-margin-bottom-2"
      data-part-fields
      ${part.type === 'items' ? '' : 'hidden'}
    >
      <label class="govuk-label" for="app-part-fields-${index}"
        >Each item has</label
      ><input
        class="govuk-input"
        id="app-part-fields-${index}"
        data-part-fields-input
        type="text"
        placeholder="field, message"
        value="${part.fields ?? ''}"
      />
    </div>
    <button
      type="button"
      class="govuk-button govuk-button--secondary app-button--small"
      data-action="remove-part"
    >
      Remove<span class="govuk-visually-hidden"> part ${part.name}</span>
    </button>
  </div>`
}

export function writeSection(tour) {
  const { draft } = tour
  const notice =
    tour.publishedVersion === 1
      ? `${tour.hasChanges ? 'You are writing version 2.' : 'Version 1 is the squad’s built-in prompt.'} Live missions don’t use the instructions below until you publish version 2. They are a starting point.`
      : `Live missions use the instructions in version ${tour.publishedVersion}.`
  return html`<div class="app-card" id="app-write">
    <h2 class="govuk-heading-m">Write it</h2>
    <div class="govuk-inset-text">${notice}</div>
    <form data-form="definition" novalidate>
      <div class="govuk-form-group">
        <label class="govuk-label" for="app-name">Name</label>
        <div class="govuk-hint" id="app-name-hint">
          Squad agents keep their names, so missions still find them.
        </div>
        <input
          class="govuk-input"
          id="app-name"
          type="text"
          value="${draft.name}"
          disabled
          aria-describedby="app-name-hint"
        />
      </div>
      <div class="govuk-form-group">
        <label class="govuk-label" for="app-profession">Profession</label
        >${select(
          'app-profession',
          'profession',
          PROFESSIONS.map((item) => [item, item]),
          draft.profession
        )}
      </div>
      <div class="govuk-form-group">
        <label class="govuk-label" for="app-role">Role</label>
        <div class="govuk-hint" id="app-role-hint">
          One sentence on what it does
        </div>
        <input
          class="govuk-input"
          id="app-role"
          name="role"
          type="text"
          maxlength="400"
          value="${draft.role}"
          aria-describedby="app-role-hint"
        />
      </div>
      <div class="govuk-form-group">
        <label class="govuk-label" for="app-instructions">Instructions</label>
        <div class="govuk-hint" id="app-instructions-hint">
          Brief it as you would a new member of your team: the standards to
          follow, what good looks like, and what it must never do
        </div>
        <textarea
          class="govuk-textarea"
          id="app-instructions"
          name="instructions"
          rows="8"
          aria-describedby="app-instructions-hint"
        >
${draft.instructions}</textarea>
      </div>
      <fieldset class="govuk-fieldset govuk-!-margin-bottom-6">
        <legend class="govuk-fieldset__legend govuk-fieldset__legend--s">
          What its answer must contain
        </legend>
        <div class="govuk-hint">
          Name each part of the answer. Tests can then check that the parts are
          filled in.
        </div>
        <div data-parts>${partsFromShape(draft.answerShape).map(partRow)}</div>
        <button
          type="button"
          class="govuk-button govuk-button--secondary app-button--small"
          data-action="add-part"
        >
          Add a part
        </button>
      </fieldset>
      <div class="govuk-form-group">
        <label class="govuk-label" for="app-work-kind"
          >What kind of work is it?</label
        >
        <div class="govuk-hint">This decides which models are good enough</div>
        ${select('app-work-kind', 'workKind', Object.entries(WORK_KINDS), draft.workKind)}
      </div>
      <div class="govuk-form-group">
        <label class="govuk-label" for="app-quality"
          >How good must the model be?</label
        >
        <div class="govuk-hint">Higher can cost more</div>
        ${select(
          'app-quality',
          'qualityBar',
          QUALITY_BARS.map((bar) => [bar.value, bar.label]),
          draft.qualityBar
        )}
      </div>
      <div class="govuk-form-group">
        <fieldset class="govuk-fieldset">
          <legend class="govuk-fieldset__legend govuk-fieldset__legend--s">
            Tools it may use
          </legend>
          <div class="govuk-checkboxes govuk-checkboxes--small">
            ${Object.entries(TOOL_NAMES).map(([id, name]) => html`<div class="govuk-checkboxes__item"><input class="govuk-checkboxes__input" id="app-tool-${id}" name="tools" type="checkbox" value="${id}" ${draft.tools.includes(id) ? 'checked' : ''} /><label class="govuk-label govuk-checkboxes__label" for="app-tool-${id}">${name}</label></div>`)}
          </div>
        </fieldset>
      </div>
      <p class="govuk-error-message" data-definition-error hidden></p>
      <div class="app-inline-controls">
        <button type="submit" class="govuk-button govuk-!-margin-bottom-0">
          Save changes</button
        ><span class="govuk-hint govuk-!-margin-bottom-0"
          >Saving keeps a draft. Nothing changes for missions until you
          publish.</span
        >
      </div>
    </form>
    <details class="govuk-details govuk-!-margin-top-4">
      <summary class="govuk-details__summary">
        <span class="govuk-details__summary-text"
          >Version history (${tour.versions.length})</span
        >
      </summary>
      <div class="govuk-details__text">
        <ul class="govuk-list">
          ${tour.versions.map((version) => html`<li><strong>Version ${version.number}</strong> ${formatTime(version.at, tour.clock)} by ${version.by}: ${version.note}</li>`)}
        </ul>
      </div>
    </details>
  </div>`
}

export function checkRow(check, parts, index) {
  const valueControl = () => {
    if (check.type === 'plain_english') {
      return html`<p class="govuk-hint">
        Checks for the GOV.UK "words to avoid", such as facilitate, leverage and
        going forward.
      </p>`
    }
    if (check.type === 'json_keys' && parts.length) {
      const chosen = String(check.value ?? '')
        .split(',')
        .map((key) => key.trim())
      return html`<fieldset class="govuk-fieldset">
        <legend class="govuk-fieldset__legend govuk-fieldset__legend--s">
          Parts
        </legend>
        <div class="govuk-checkboxes govuk-checkboxes--small">
          ${parts.map((part) => html`<div class="govuk-checkboxes__item"><input class="govuk-checkboxes__input" id="app-check-${index}-${part}" data-check-key="${part}" type="checkbox" ${chosen.includes(part) ? 'checked' : ''} /><label class="govuk-label govuk-checkboxes__label" for="app-check-${index}-${part}">${part}</label></div>`)}
        </div>
      </fieldset>`
    }
    const isJudge = check.type === 'judge'
    return html`<label class="govuk-label" for="app-check-value-${index}"
        >${isJudge ? 'What it should mark' : 'Value'}</label
      >${isJudge ? html`<div class="govuk-hint">Another model, from a different family, decides pass or fail</div>` : ''}<input
        class="govuk-input"
        id="app-check-value-${index}"
        data-check-value
        type="text"
        value="${check.value ?? ''}"
        placeholder="${VALUE_HINTS[check.type] ?? ''}"
      />`
  }
  return html`<div class="app-check-row" data-check>
    <div class="govuk-form-group govuk-!-margin-bottom-2">
      <label class="govuk-label" for="app-check-type-${index}">Check</label
      ><select
        class="govuk-select"
        id="app-check-type-${index}"
        data-check-type
      >
        ${Object.entries(CHECK_LABELS).map(([value, label]) => html`<option value="${value}" ${check.type === value ? 'selected' : ''}>${label}</option>`)}
      </select>
    </div>
    <div class="app-check-row__value">${valueControl()}</div>
    <button
      type="button"
      class="govuk-button govuk-button--secondary app-button--small"
      data-action="remove-check"
    >
      Remove<span class="govuk-visually-hidden"> check ${index + 1}</span>
    </button>
  </div>`
}

function resultItem(result) {
  return html`<li class="app-result-item">
    <p class="govuk-body govuk-!-margin-bottom-1">
      <strong
        class="govuk-tag ${result.ok ? 'govuk-tag--green' : 'govuk-tag--red'}"
        >${result.ok ? 'Pass' : 'Fail'}</strong
      >
      <strong>${result.name}</strong>
    </p>
    <ul class="govuk-list govuk-body-s">
      ${result.checks.map((check) => html`<li><span aria-hidden="true">${check.ok ? '✓' : '✗'}</span><span class="govuk-visually-hidden">${check.ok ? 'Passed' : 'Failed'}:</span> ${checkLabel(check.type)}: ${check.detail}${check.byJudge ? ' (marked by the judge model)' : ''}</li>`)}
    </ul>
    <details class="govuk-details govuk-!-margin-bottom-2">
      <summary class="govuk-details__summary">
        <span class="govuk-details__summary-text">The agent's answer</span>
      </summary>
      <pre class="app-code">${JSON.stringify(result.answer, null, 2)}</pre>
    </details>
  </li>`
}

export function testSection(tour, form) {
  const parts = Object.keys(tour.draft.answerShape)
  const editing = form.editingTestId
    ? tour.tests.find((test) => test.id === form.editingTestId)
    : null
  const checks = form.checks
  return html`<div class="app-card" id="app-test">
    <h2 class="govuk-heading-m">
      Test it
      <strong class="govuk-tag govuk-tag--grey"
        >${activeTestCount(tour)}</strong
      >
    </h2>
    <p class="govuk-body-s">
      Each test is a question for the agent and what a good answer must do.
      Untick a test to leave it out of runs.
    </p>
    <details
      class="govuk-details"
      data-test-details
      ${form.open || !tour.tests.length ? 'open' : ''}
    >
      <summary class="govuk-details__summary">
        <span class="govuk-details__summary-text"
          >${editing ? `Edit "${editing.name}"` : 'Add a test'}</span
        >
      </summary>
      <div class="govuk-details__text">
        <form data-form="test" novalidate>
          <div class="govuk-form-group">
            <label class="govuk-label" for="app-test-name">Name</label
            ><input
              class="govuk-input"
              id="app-test-name"
              name="name"
              type="text"
              value="${form.name}"
            />
          </div>
          <div class="govuk-form-group">
            <label class="govuk-label" for="app-test-input"
              >What the agent is asked</label
            ><textarea
              class="govuk-textarea"
              id="app-test-input"
              name="input"
              rows="3"
            >
${form.input}</textarea>
          </div>
          <fieldset class="govuk-fieldset govuk-!-margin-bottom-4">
            <legend class="govuk-fieldset__legend govuk-fieldset__legend--s">
              A good answer
            </legend>
            <div data-checks>
              ${checks.map((check, index) => checkRow(check, parts, index))}
            </div>
            <button
              type="button"
              class="govuk-button govuk-button--secondary app-button--small"
              data-action="add-check"
            >
              Add another check
            </button>
          </fieldset>
          <p class="govuk-error-message" data-test-error hidden></p>
          <div class="govuk-button-group">
            <button type="submit" class="govuk-button">Save test</button>
            <button
              type="button"
              class="govuk-button govuk-button--secondary"
              data-action="try-test"
            >
              Try it first
            </button>
            ${editing ? html`<button type="button" class="govuk-button govuk-button--secondary" data-action="cancel-edit">Cancel</button>` : ''}
          </div>
          <div aria-live="polite">
            ${
              form.tryResult
                ? html`<p class="govuk-body-s">
                      Tried with pre-set answers. Not saved yet.
                    </p>
                    <ul class="govuk-list">
                      ${resultItem(form.tryResult)}
                    </ul>`
                : ''
            }
          </div>
        </form>
      </div>
    </details>
    <table class="govuk-table">
      <thead class="govuk-table__head">
        <tr class="govuk-table__row">
          <th scope="col" class="govuk-table__header">Test</th>
          <th scope="col" class="govuk-table__header">A good answer</th>
          <th scope="col" class="govuk-table__header">In runs</th>
          <th scope="col" class="govuk-table__header">
            <span class="govuk-visually-hidden">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody class="govuk-table__body">
        ${
          tour.tests.length
            ? tour.tests.map(
                (test) =>
                  html`<tr class="govuk-table__row">
                    <td class="govuk-table__cell">
                      <strong>${test.name}</strong><br /><span
                        class="govuk-body-s"
                        >${test.input.length > 160 ? test.input.slice(0, 160) + '…' : test.input}</span
                      >
                    </td>
                    <td class="govuk-table__cell govuk-body-s">
                      ${test.checks.map((check) => html`${checkLabel(check.type)}${check.value ? html`: <em>${check.value}</em>` : ''}<br />`)}
                    </td>
                    <td class="govuk-table__cell">
                      <div class="govuk-checkboxes govuk-checkboxes--small">
                        <div class="govuk-checkboxes__item">
                          <input
                            class="govuk-checkboxes__input"
                            id="app-include-${test.id}"
                            type="checkbox"
                            data-input="include-test"
                            data-key="${test.id}"
                            ${test.active ? 'checked' : ''}
                          /><label
                            class="govuk-label govuk-checkboxes__label"
                            for="app-include-${test.id}"
                            ><span class="govuk-visually-hidden"
                              >Include ${test.name} in runs</span
                            ></label
                          >
                        </div>
                      </div>
                    </td>
                    <td class="govuk-table__cell">
                      <div class="govuk-button-group govuk-!-margin-bottom-0">
                        <button
                          type="button"
                          class="govuk-button govuk-button--secondary app-button--small"
                          data-action="edit-test"
                          data-key="${test.id}"
                        >
                          Edit<span class="govuk-visually-hidden">
                            ${test.name}</span
                          ></button
                        ><button
                          type="button"
                          class="govuk-button govuk-button--secondary app-button--small"
                          data-action="delete-test"
                          data-key="${test.id}"
                        >
                          Delete<span class="govuk-visually-hidden">
                            ${test.name}</span
                          >
                        </button>
                      </div>
                    </td>
                  </tr>`
              )
            : html`<tr class="govuk-table__row">
                <td class="govuk-table__cell" colspan="4">No tests yet.</td>
              </tr>`
        }
      </tbody>
    </table>
  </div>`
}

export function runResult(tour, run) {
  if (!run) return ''
  const level = nextLevel(tour)
  const bar = EVIDENCE_RULES[level]?.minPassRate ?? 0.9
  const running = run.status === 'running'
  const good = run.total && run.passed / run.total >= bar
  return html`<div class="app-run">
    <p class="govuk-body govuk-!-margin-bottom-1">
      <span class="app-run__score">${run.passed} of ${run.total}</span>
      <strong
        class="govuk-tag ${running ? 'govuk-tag--grey' : good ? 'govuk-tag--green' : 'govuk-tag--red'}"
        >${running ? 'running…' : `${formatPercent(run.passed, run.total)} passed`}</strong
      >
      ${!running && level && EVIDENCE_RULES[level] ? html`<span class="govuk-body-s"> (${level} needs ${Math.round(bar * 100)}%)</span>` : ''}
    </p>
    <p class="govuk-body-s">
      ${run.version ? `Version ${run.version}` : 'Draft'} · pre-set answers · £0
      · ${formatTime(run.startedAt, tour.clock)}
    </p>
    <div
      class="app-progress"
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="${run.total}"
      aria-valuenow="${run.results.length}"
      aria-label="Tests run"
    >
      <span
        class="app-progress__done"
        data-width="${run.total ? ((100 * run.results.length) / run.total).toFixed(1) : 0}"
      ></span>
    </div>
    ${run.status === 'stopped' ? html`<div class="govuk-error-message">Stopped: ${run.error}</div>` : ''}
    <ul class="govuk-list">
      ${run.results.map(resultItem)}
    </ul>
  </div>`
}

export function runSection(tour, shownRun, isRunning) {
  const finished = tour.runs.filter((run) => run.status !== 'running')
  return html`<div class="app-card" id="app-run">
    <h2 class="govuk-heading-m">Run the tests</h2>
    <p class="govuk-body-s">
      ${tour.hasChanges ? 'This will test your unpublished draft. Draft runs are for trying things out; only runs on a published version count towards promotion.' : `This will test version ${tour.publishedVersion}, the published version.`}
    </p>
    <div class="govuk-button-group">
      <button
        type="button"
        class="govuk-button"
        data-action="run"
        ${isRunning ? 'disabled' : ''}
      >
        Run the tests
      </button>
      ${isRunning ? html`<button type="button" class="govuk-button govuk-button--warning" data-action="stop-run">Stop</button>` : ''}
    </div>
    <p class="govuk-body-s">
      ${plural(activeTestCount(tour), 'test')}. In this tour, runs use pre-set
      answers and cost nothing.
    </p>
    <div data-run-result>${runResult(tour, shownRun)}</div>
    ${
      finished.length
        ? html`<details class="govuk-details">
            <summary class="govuk-details__summary">
              <span class="govuk-details__summary-text"
                >Earlier runs (${finished.length})</span
              >
            </summary>
            <div class="govuk-details__text">
              <table class="govuk-table">
                <thead class="govuk-table__head">
                  <tr class="govuk-table__row">
                    <th scope="col" class="govuk-table__header">When</th>
                    <th scope="col" class="govuk-table__header">Tested</th>
                    <th scope="col" class="govuk-table__header">Passed</th>
                    <th scope="col" class="govuk-table__header">
                      <span class="govuk-visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody class="govuk-table__body">
                  ${[...finished].reverse().map(
                    (run) =>
                      html`<tr class="govuk-table__row">
                        <td class="govuk-table__cell">
                          ${formatTime(run.startedAt, tour.clock)}
                        </td>
                        <td class="govuk-table__cell">
                          ${run.version ? `Version ${run.version}` : 'Draft'}
                        </td>
                        <td class="govuk-table__cell">
                          ${run.passed} of ${run.total}
                          (${formatPercent(run.passed, run.total)})
                        </td>
                        <td class="govuk-table__cell">
                          <button
                            type="button"
                            class="govuk-button govuk-button--secondary app-button--small"
                            data-action="show-run"
                            data-key="${run.id}"
                          >
                            Show<span class="govuk-visually-hidden">
                              run ${run.id}</span
                            >
                          </button>
                        </td>
                      </tr>`
                  )}
                </tbody>
              </table>
            </div>
          </details>`
        : ''
    }
  </div>`
}

function promotionRequest(tour) {
  const request = tour.promotion
  const approval = (role, label) =>
    request[role]
      ? html`<li>
          ✓ <strong>${label}:</strong> approved by ${request[role]}
          ${formatTime(request[`${role}At`], tour.clock)}
        </li>`
      : html`<li>
          ○ <strong>${label}:</strong> not yet
          <button
            type="button"
            class="govuk-button app-button--small govuk-!-margin-bottom-0"
            data-action="approve"
            data-key="${role}"
          >
            Approve as the ${label.toLowerCase()}
          </button>
        </li>`
  return html`<div class="app-request">
    <p class="govuk-body">
      <strong>Request to move ${request.from} → ${request.to}</strong>, asked by
      ${request.askedBy} ${formatTime(request.askedAt, tour.clock)}:
      ${request.reason}
    </p>
    <p class="govuk-body-s">
      Based on version ${request.version}. The evidence is checked again when
      the second approval goes in. Two different people must approve.
    </p>
    <ul class="govuk-list">
      ${approval('sponsor', 'Sponsor')}${approval('assurance', 'Assurance lead')}
    </ul>
    <p class="govuk-body-s">
      In this tour you play both people. The live service refuses a second
      approval from the same person.
    </p>
    <button
      type="button"
      class="govuk-button govuk-button--secondary app-button--small"
      data-action="withdraw"
    >
      Withdraw the request
    </button>
  </div>`
}

function promotionBody(tour, now) {
  if (tour.promotion) return promotionRequest(tour)
  const level = nextLevel(tour)
  if (!level || level === 'L4') {
    return html`<p class="govuk-body">L4 (unattended) is on hold.</p>`
  }
  const evidence = evidenceFor(tour, level, now)
  if (!evidence.ok) {
    return html`<p class="govuk-body">
      <strong>Not ready for ${level} yet.</strong> ${evidence.summary}
    </p>`
  }
  return html`<div class="app-result app-result--ok">${evidence.summary}</div>
    <form data-form="promotion" novalidate>
      <div class="govuk-form-group">
        <label class="govuk-label" for="app-promotion-reason"
          >Why should it move to ${level}?</label
        ><input
          class="govuk-input"
          id="app-promotion-reason"
          name="reason"
          type="text"
        />
      </div>
      <p class="govuk-error-message" data-promotion-error hidden></p>
      <button type="submit" class="govuk-button">
        Ask for promotion to ${level}
      </button>
    </form>
    <p class="govuk-body-s">
      The sponsor and the assurance lead then approve it. They must be two
      different people.
    </p>`
}

const OUTCOMES = {
  done: 'Promoted',
  refused: 'Refused',
  withdrawn: 'Withdrawn'
}

export function promoteSection(tour, now) {
  const next = nextLevel(tour)
  return html`<div class="app-card" id="app-promote">
    <h2 class="govuk-heading-m">Promote it</h2>
    <ol class="app-ladder" aria-label="Autonomy levels">
      ${LEVEL_ORDER.map((level) => html`<li class="app-ladder__level ${level === tour.level ? 'app-ladder__level--current' : ''} ${level === next ? 'app-ladder__level--next' : ''}">${level}${level === tour.level ? ' (now)' : ''}</li>`)}
    </ol>
    ${promotionBody(tour, now)}
    ${
      tour.pastPromotions.length
        ? html`<details class="govuk-details">
            <summary class="govuk-details__summary">
              <span class="govuk-details__summary-text"
                >Earlier requests (${tour.pastPromotions.length})</span
              >
            </summary>
            <div class="govuk-details__text">
              <ul class="govuk-list">
                ${tour.pastPromotions.map((request) => html`<li>${formatTime(request.askedAt, tour.clock)}: ${request.from} → ${request.to}, asked by ${request.askedBy}. <strong>${OUTCOMES[request.status]}</strong>${request.note ? `: ${request.note}` : ''}</li>`)}
              </ul>
            </div>
          </details>`
        : ''
    }
    <p class="govuk-body-s">${rulesText()}</p>
  </div>`
}
