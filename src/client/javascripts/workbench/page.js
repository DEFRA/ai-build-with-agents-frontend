import { SQUAD } from './data.js'
import {
  addTest,
  approvePromotion,
  askForPromotion,
  changeTest,
  createTour,
  deleteTest,
  publish,
  runOneTest,
  runTests,
  saveDraft,
  withdrawPromotion
} from './tour.js'
import { nextStep } from './next-step.js'
import { shapeFromParts } from './answer-parts.js'
import { agentListFilters, agentListItems } from './views/agent-list.js'
import { otherAgent, startHere } from './views/start-here.js'
import {
  checkRow,
  headerSection,
  partRow,
  promoteSection,
  runResult,
  runSection,
  testSection,
  writeSection
} from './views/agent-page.js'
import { html } from '../common/html.js'

/**
 * Connects the tour to the page. Sections are redrawn separately so a test
 * run's progress never wipes out what someone is typing.
 */

const TOUR_AGENT = 'content-designer'
const MIN_TEST_NAME = 2
const MIN_TEST_INPUT = 3

function emptyTestForm() {
  return {
    editingTestId: null,
    name: '',
    input: '',
    checks: [{ type: 'contains', value: '' }],
    open: false,
    tryResult: null
  }
}

export class WorkbenchPage {
  constructor(root, { clock, sleep, toast, confirm }) {
    this.root = root
    this.clock = clock
    this.sleep = sleep
    this.toast = toast
    this.confirm = confirm
    this.window = root.ownerDocument.defaultView
    this.list = root.querySelector('[data-agent-list]')
    this.page = root.querySelector('[data-agent-page]')
    this.reset()
  }

  reset() {
    this.tour = createTour(this.clock)
    this.filter = { query: '', profession: '' }
    this.testForm = emptyTestForm()
    this.shownRun = null
    this.runController = null
  }

  start() {
    this.root.querySelector('[data-filters]').innerHTML =
      String(agentListFilters())
    this.root.addEventListener('click', (event) => this.onClick(event))
    this.root.addEventListener('submit', (event) => this.onSubmit(event))
    this.root.addEventListener('input', (event) => this.onInput(event))
    this.root.addEventListener('change', (event) => this.onChange(event))
    this.window.addEventListener('hashchange', () => this.renderAll())
    this.renderAll()
  }

  get selected() {
    return decodeURIComponent(this.window.location.hash.slice(1))
  }

  renderAll() {
    this.root.classList.toggle(
      'app-workbench--agent-open',
      Boolean(this.selected)
    )
    this.renderList()
    const agent = SQUAD.find((item) => item.id === this.selected)
    if (!agent) {
      this.page.innerHTML = String(startHere())
    } else if (agent.id !== TOUR_AGENT) {
      this.page.innerHTML = String(
        html`<a class="govuk-back-link app-all-agents" href="#">All agents</a
          >${otherAgent(agent)}`
      )
    } else {
      this.page.innerHTML = String(
        html`<a class="govuk-back-link app-all-agents" href="#">All agents</a>
          <div data-section="header"></div>
          <div data-section="write"></div>
          <div data-section="test"></div>
          <div data-section="run"></div>
          <div data-section="promote"></div>`
      )
      this.renderSections(['header', 'write', 'test', 'run', 'promote'])
    }
  }

  renderList() {
    this.list.innerHTML = String(
      agentListItems(this.tour, this.filter, this.selected)
    )
  }

  renderSections(names) {
    const now = this.clock.now()
    const step = nextStep(this.tour, now)
    const builders = {
      header: () => headerSection(this.tour, step),
      write: () => writeSection(this.tour),
      test: () => testSection(this.tour, this.testForm),
      run: () =>
        runSection(this.tour, this.shownRun, Boolean(this.runController)),
      promote: () => promoteSection(this.tour, now)
    }
    for (const name of names) {
      const section = this.page.querySelector(`[data-section="${name}"]`)
      if (section) section.innerHTML = String(builders[name]())
    }
    for (const element of this.page.querySelectorAll('[data-width]')) {
      element.style.width = `${element.dataset.width}%`
    }
  }

  /** Redraws everything except the forms people may be typing in. */
  renderProgress() {
    this.renderList()
    this.renderSections(['header', 'run', 'promote'])
  }

  async startRun() {
    if (this.runController) return
    this.runController = new AbortController()
    this.renderSections(['run'])
    const run = runTests(this.tour, {
      sleep: this.sleep,
      signal: this.runController.signal,
      onProgress: (progress) => {
        this.shownRun = progress
        this.renderProgress()
      }
    })
    await run
    this.runController = null
    this.renderProgress()
  }

  async onClick(event) {
    const button = event.target.closest('[data-action]')
    if (!button) return
    const { action, key } = button.dataset
    const handler = this.actions[action]
    if (handler) await handler.call(this, key, button)
  }

  actions = {
    'reset-tour': function () {
      this.runController?.abort()
      this.reset()
      this.window.location.hash = ''
      this.renderAll()
    },
    next: function (key) {
      if (key === 'run') return this.startRun()
      if (key === 'write') return this.focus('#app-instructions')
      if (key === 'add-test') {
        this.testForm.open = true
        this.renderSections(['test'])
        return this.focus('#app-test-name')
      }
      if (key === 'publish') {
        this.page.querySelector('[data-form="publish"]').hidden = false
        return this.focus('#app-publish-note')
      }
      this.page.querySelector('#app-promote').scrollIntoView()
      this.focus('#app-promotion-reason')
    },
    run: function () {
      return this.startRun()
    },
    'stop-run': function () {
      this.runController?.abort()
    },
    'show-run': function (key) {
      this.shownRun = this.tour.runs.find((run) => String(run.id) === key)
      this.renderSections(['run'])
    },
    'add-part': function () {
      const parts = this.page.querySelector('[data-parts]')
      parts.insertAdjacentHTML(
        'beforeend',
        String(partRow({ name: '', type: 'text' }, parts.children.length))
      )
      parts.lastElementChild.querySelector('[data-part-name]').focus()
    },
    'remove-part': function (_key, button) {
      button.closest('[data-part]').remove()
    },
    'add-check': function () {
      this.readTestForm()
      this.testForm.checks.push({ type: 'contains', value: '' })
      this.renderSections(['test'])
    },
    'remove-check': function (_key, button) {
      this.readTestForm()
      const index = [...this.page.querySelectorAll('[data-check]')].indexOf(
        button.closest('[data-check]')
      )
      this.testForm.checks.splice(index, 1)
      this.renderSections(['test'])
    },
    'try-test': function () {
      const test = this.readTestForm()
      const problem = this.testProblem(test, { requireName: false })
      if (problem) return this.showError('[data-test-error]', problem)
      this.testForm.tryResult = runOneTest(
        {
          id: this.testForm.editingTestId ?? 'trying',
          name: test.name || 'This test',
          ...test
        },
        this.tour.draft.instructions
      )
      this.renderSections(['test'])
    },
    'edit-test': function (key) {
      const test = this.tour.tests.find((item) => item.id === key)
      this.testForm = {
        editingTestId: key,
        name: test.name,
        input: test.input,
        checks: structuredClone(test.checks),
        open: true,
        tryResult: null
      }
      this.renderSections(['test'])
      this.focus('#app-test-name')
    },
    'cancel-edit': function () {
      this.testForm = emptyTestForm()
      this.renderSections(['test'])
    },
    'delete-test': function (key) {
      const test = this.tour.tests.find((item) => item.id === key)
      if (!this.confirm(`Delete the test "${test.name}"?`)) return
      deleteTest(this.tour, key)
      this.toast('Test deleted.', 'success')
      this.renderAll()
    },
    approve: function (key) {
      const outcome = approvePromotion(this.tour, key)
      if (outcome.promoted) {
        this.toast(`Content designer is now ${this.tour.level}.`, 'success')
      } else if (outcome.problem) this.toast(outcome.problem, 'error')
      else this.toast('Approved. It now needs the other approval.', 'success')
      this.renderAll()
    },
    withdraw: function () {
      if (!this.confirm('Withdraw this request?')) return
      withdrawPromotion(this.tour)
      this.toast('Request withdrawn.', 'success')
      this.renderAll()
    }
  }

  focus(selector) {
    this.page.querySelector(selector)?.focus()
  }

  showError(selector, message) {
    const error = this.page.querySelector(selector)
    error.hidden = false
    error.textContent = message
  }

  readTestForm() {
    const form = this.page.querySelector('[data-form="test"]')
    if (!form) return null
    const checks = [...form.querySelectorAll('[data-check]')].map((row) => {
      const type = row.querySelector('[data-check-type]').value
      const keys = [...row.querySelectorAll('[data-check-key]')]
      const value = keys.length
        ? keys
            .filter((box) => box.checked)
            .map((box) => box.dataset.checkKey)
            .join(', ')
        : (row.querySelector('[data-check-value]')?.value ?? '')
      return type === 'plain_english' ? { type } : { type, value }
    })
    Object.assign(this.testForm, {
      name: form.elements.name.value,
      input: form.elements.input.value,
      checks,
      open: true
    })
    return {
      name: this.testForm.name.trim(),
      input: this.testForm.input.trim(),
      checks
    }
  }

  testProblem(test, { requireName = true } = {}) {
    if (requireName && test.name.length < MIN_TEST_NAME) {
      return 'Give the test a name.'
    }
    if (test.input.length < MIN_TEST_INPUT) {
      return 'Write what the agent is asked.'
    }
    if (!test.checks.length) return 'Add at least one check.'
    const missingValue = test.checks.find(
      (check) =>
        check.type !== 'plain_english' && !String(check.value ?? '').trim()
    )
    if (missingValue) return 'Give a value for every check.'
    if (
      test.checks.some(
        (check) => check.type === 'max_words' && !/^\d+$/.test(check.value)
      )
    ) {
      return 'The word limit must be a number.'
    }
    return null
  }

  readDefinition(form) {
    const parts = [...form.querySelectorAll('[data-part]')].map((row) => ({
      name: row.querySelector('[data-part-name]').value,
      type: row.querySelector('[data-part-type]').value,
      fields: row.querySelector('[data-part-fields-input]').value
    }))
    const { shape, problem } = shapeFromParts(parts)
    if (problem) return { problem }
    const data = new FormData(form)
    return {
      definition: {
        profession: data.get('profession'),
        role: data.get('role'),
        instructions: data.get('instructions'),
        answerShape: shape,
        workKind: data.get('workKind'),
        qualityBar: Number(data.get('qualityBar')),
        tools: data.getAll('tools')
      }
    }
  }

  onSubmit(event) {
    const form = event.target.closest('[data-form]')
    if (!form) return
    event.preventDefault()
    const submit = this.submissions[form.dataset.form]
    submit?.call(this, form)
  }

  submissions = {
    definition: function (form) {
      const { definition, problem } = this.readDefinition(form)
      if (problem) return this.showError('[data-definition-error]', problem)
      saveDraft(this.tour, definition)
      this.toast(
        'Changes saved as a draft. Run the tests to try them.',
        'success'
      )
      this.renderAll()
    },
    test: function () {
      const test = this.readTestForm()
      const problem = this.testProblem(test)
      if (problem) return this.showError('[data-test-error]', problem)
      if (this.testForm.editingTestId) {
        changeTest(this.tour, this.testForm.editingTestId, test)
      } else addTest(this.tour, test)
      this.toast(
        this.testForm.editingTestId ? 'Test saved.' : 'Test added.',
        'success'
      )
      this.testForm = emptyTestForm()
      this.renderAll()
    },
    publish: function (form) {
      const outcome = publish(this.tour, form.elements.note.value)
      if (outcome.problem) return this.toast(outcome.problem, 'error')
      const runAgain = form.elements.runAgain.checked
      this.toast(
        `Published version ${outcome.number}.${runAgain ? ' Running the tests on it now.' : ''}`,
        'success'
      )
      this.renderAll()
      if (runAgain) this.startRun()
    },
    promotion: function (form) {
      const outcome = askForPromotion(this.tour, form.elements.reason.value)
      if (outcome.problem) {
        return this.showError('[data-promotion-error]', outcome.problem)
      }
      this.toast(
        'Request sent. The sponsor and the assurance lead can now approve it.',
        'success'
      )
      this.renderAll()
    }
  }

  onInput(event) {
    const { input } = event.target.dataset
    if (input === 'agent-search') {
      this.filter.query = event.target.value
      this.renderList()
    }
  }

  onChange(event) {
    const target = event.target
    if (target.dataset.input === 'agent-profession') {
      this.filter.profession = target.value
      this.renderList()
    } else if (target.dataset.input === 'include-test') {
      changeTest(this.tour, target.dataset.key, { active: target.checked })
      this.renderAll()
    } else if (target.matches('[data-part-type]')) {
      target.closest('[data-part]').querySelector('[data-part-fields]').hidden =
        target.value !== 'items'
    } else if (target.matches('[data-check-type]')) {
      this.readTestForm()
      this.renderSections(['test'])
    }
  }
}

export { checkRow, runResult }
