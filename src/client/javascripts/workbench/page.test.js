// @vitest-environment jsdom
import { WorkbenchPage } from './page.js'
import { createFakeClock } from '../test-helpers/fake-session.js'
import { SUGGESTED_SENTENCE } from './next-step.js'
import { StoppedError } from '../common/timing.js'

// jsdom does no layout
window.Element.prototype.scrollIntoView = vi.fn()

const MARKUP = `<div data-module="app-workbench">
  <button type="button" data-action="reset-tour">Start the tour again</button>
  <div data-filters></div><div data-agent-list></div><div data-agent-page></div>
</div>`

function setUp() {
  document.body.innerHTML = MARKUP
  window.location.hash = ''
  const clock = createFakeClock()
  const toasts = []
  const root = document.querySelector('[data-module="app-workbench"]')
  const page = new WorkbenchPage(root, {
    clock,
    sleep: async (milliseconds, signal) => {
      await new Promise((resolve) => setTimeout(resolve, 0))
      if (signal?.aborted) {
        throw new StoppedError()
      }
      clock.advance(milliseconds)
    },
    toast: (text, kind) => toasts.push({ text, kind }),
    confirm: () => true
  })
  page.start()
  return { root, page, toasts, clock }
}

const text = (root) =>
  root.querySelector('[data-agent-page]').textContent.replace(/\s+/g, ' ')

async function open(page, agentId) {
  window.location.hash = agentId
  page.renderAll()
}

async function click(page, root, selector) {
  const element = root.querySelector(selector)
  await page.onClick({ target: element })
}

function submit(page, root, form) {
  page.onSubmit({
    target: root.querySelector(`[data-form="${form}"]`),
    preventDefault: () => {}
  })
}

async function saveInstructions(page, root, extra) {
  const instructions = root.querySelector('#app-instructions')
  instructions.value = `${instructions.value} ${extra}`
  submit(page, root, 'definition')
}

describe('#WorkbenchPage', () => {
  test('Should start on the welcome panel with the squad listed', () => {
    const { root } = setUp()

    expect(root.querySelectorAll('[data-agent-list] a').length).toBe(16)
    expect(text(root)).toContain('content designer')
  })

  test('Should filter the squad by name and profession', () => {
    const { root, page } = setUp()
    const search = root.querySelector('[data-input="agent-search"]')
    search.value = 'designer'
    page.onInput({ target: search })
    expect(root.querySelectorAll('[data-agent-list] a').length).toBe(3)

    const profession = root.querySelector('[data-input="agent-profession"]')
    profession.value = 'Security'
    page.onChange({ target: profession })
    expect(root.querySelector('[data-agent-list]').textContent).toContain(
      'No agents match'
    )
  })

  test('Should show other agents as not part of the tour', async () => {
    const { root, page } = setUp()
    await open(page, 'developer')

    expect(text(root)).toContain('Developer')
    expect(root.querySelector('[data-section="write"]')).toBeNull()
  })

  test('Should follow the tour from instructions to promotion', async () => {
    const { root, page, toasts } = setUp()
    await open(page, 'content-designer')
    expect(text(root)).toContain(SUGGESTED_SENTENCE)

    await saveInstructions(page, root, 'Keep sentences short.')
    expect(text(root)).toContain('Try your changes')

    await click(page, root, '[data-action="next"]')
    expect(text(root)).toContain('passed 4 of 5')
    expect(text(root)).toContain("Doesn't include")

    await saveInstructions(page, root, SUGGESTED_SENTENCE)
    await click(page, root, '[data-action="run"]')
    expect(text(root)).toContain('passed 5 of 5')

    root.querySelector('#app-publish-note').value =
      'Error messages start with Enter'
    submit(page, root, 'publish')
    await vi.waitFor(() => expect(page.runController).toBeNull(), {
      timeout: 5000
    })
    expect(toasts.map((toast) => toast.text)).toContain(
      'Published version 2. Running the tests on it now.'
    )

    await click(page, root, '[data-action="next"]')
    root.querySelector('#app-promotion-reason').value =
      'Passes every test on version 2'
    submit(page, root, 'promotion')
    await click(page, root, '[data-action="approve"][data-key="sponsor"]')
    await click(page, root, '[data-action="approve"][data-key="assurance"]')

    expect(toasts.at(-1).text).toBe('Content designer is now L2.')
    expect(text(root)).toContain(
      'L3 needs at least 10 tests, and this agent has 5. Add 5 more, then run them on version 2.'
    )
  })

  test('Should add, try, edit and delete a test', async () => {
    const { root, page } = setUp()
    await open(page, 'content-designer')
    await click(page, root, '[data-action="next"]')
    await saveInstructions(page, root, 'More words.')

    page.testForm.open = true
    page.renderSections(['test'])
    await click(page, root, '[data-action="add-check"]')
    await click(page, root, '[data-action="remove-check"]')
    root.querySelector('#app-test-name').value = 'Mentions hedgerows'
    root.querySelector('#app-test-input').value =
      'Describe the service in one line.'
    root.querySelector('[data-check-value]').value = 'hedgerows'
    await click(page, root, '[data-action="try-test"]')
    expect(text(root)).toContain('Pass')

    submit(page, root, 'test')
    expect(page.tour.tests).toHaveLength(6)

    const added = page.tour.tests.at(-1).id
    await click(page, root, `[data-action="edit-test"][data-key="${added}"]`)
    expect(root.querySelector('#app-test-name').value).toBe(
      'Mentions hedgerows'
    )
    await click(page, root, '[data-action="cancel-edit"]')

    const include = root.querySelector(
      `[data-input="include-test"][data-key="${added}"]`
    )
    include.checked = false
    page.onChange({ target: include })
    expect(page.tour.tests.at(-1).active).toBe(false)

    await click(page, root, `[data-action="delete-test"][data-key="${added}"]`)
    expect(page.tour.tests).toHaveLength(5)
  })

  test('Should explain what is wrong with an incomplete test', async () => {
    const { root, page } = setUp()
    await open(page, 'content-designer')
    page.testForm.open = true
    page.renderSections(['test'])

    submit(page, root, 'test')
    expect(root.querySelector('[data-test-error]').textContent).toBe(
      'Give the test a name.'
    )

    root.querySelector('#app-test-name').value = 'A test'
    submit(page, root, 'test')
    expect(root.querySelector('[data-test-error]').textContent).toBe(
      'Write what the agent is asked.'
    )
  })

  test('Should add and remove parts of the answer', async () => {
    const { root, page } = setUp()
    await open(page, 'content-designer')
    const before = root.querySelectorAll('[data-part]').length

    await click(page, root, '[data-action="add-part"]')
    expect(root.querySelectorAll('[data-part]').length).toBe(before + 1)

    const type = root.querySelector('[data-part]:last-child [data-part-type]')
    root.querySelector('[data-part]:last-child [data-part-name]').value =
      'reasons'
    type.value = 'items'
    page.onChange({ target: type })
    expect(
      root.querySelector('[data-part]:last-child [data-part-fields]').hidden
    ).toBe(false)

    submit(page, root, 'definition')
    expect(root.querySelector('[data-definition-error]').hidden).toBe(false)

    await click(
      page,
      root,
      '[data-part]:last-child [data-action="remove-part"]'
    )
    expect(root.querySelectorAll('[data-part]').length).toBe(before)
  })

  test('Should withdraw a request and start the tour again', async () => {
    const { root, page } = setUp()
    await open(page, 'content-designer')
    await saveInstructions(page, root, SUGGESTED_SENTENCE)
    root.querySelector('#app-publish-note').value = 'Adds the Enter rule'
    submit(page, root, 'publish')
    await vi.waitFor(() => expect(page.runController).toBeNull(), {
      timeout: 5000
    })
    await click(page, root, '[data-action="next"]')
    root.querySelector('#app-promotion-reason').value = 'Passes every test'
    submit(page, root, 'promotion')

    await click(page, root, '[data-action="withdraw"]')
    expect(page.tour.promotion).toBeNull()

    await click(page, root, '[data-action="reset-tour"]')
    expect(page.tour.publishedVersion).toBe(1)
    expect(window.location.hash).toBe('')
  })

  test('Should stop a run part way and show an earlier one', async () => {
    const { root, page } = setUp()
    await open(page, 'content-designer')
    const running = page.startRun()
    await click(page, root, '[data-action="stop-run"]')
    await running

    expect(page.tour.runs.at(-1).status).toBe('stopped')
    await click(
      page,
      root,
      `[data-action="show-run"][data-key="${page.tour.runs[0].id}"]`
    )
    expect(page.shownRun.id).toBe(page.tour.runs[0].id)
  })
})
