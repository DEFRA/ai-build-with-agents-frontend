// @vitest-environment jsdom
import { createFakeSession } from '../test-helpers/fake-session.js'
import { MissionPage, viewFromHash } from './page.js'
import { VIEWS } from './data.js'

const MARKUP = `<div data-module="app-mission">
  <div data-status-bar></div><div data-view-navigation></div><div data-view></div>
  <button type="button" data-action="back-to-decision" data-back-to-decision hidden>Back to the decision</button>
</div>`

// jsdom does no layout
window.Element.prototype.scrollIntoView = vi.fn()

function setUp(options) {
  document.body.innerHTML = MARKUP
  window.location.hash = ''
  const root = document.querySelector('[data-module="app-mission"]')
  const fake = createFakeSession(options)
  fake.session.ui.navigate = (view) => {
    window.location.hash = view
  }
  const page = new MissionPage(root, fake.session)
  page.ui = fake.session.ui
  page.start()
  return { root, page, ...fake }
}

async function show(page, view) {
  window.location.hash = view
  page.route()
  await Promise.resolve()
}

async function startMission(root, page, changes = {}) {
  const form = root.querySelector('[data-form="start"]')
  for (const [name, value] of Object.entries({ pace: 'fast', ...changes })) {
    form.elements[name].value = value
  }
  await page.onSubmit({ target: form, preventDefault: () => {} })
}

describe('#MissionPage', () => {
  afterEach(() => {
    vi.clearAllTimers()
  })

  test('Should choose the view from the address', () => {
    expect(viewFromHash('#audit')).toBe('audit')
    expect(viewFromHash('#nonsense')).toBe('mission')
    expect(viewFromHash('')).toBe('mission')
  })

  test('Should show every view before a mission starts', async () => {
    const { root, page } = setUp()

    for (const view of VIEWS) {
      await show(page, view.id)
      expect(root.querySelector('[data-view]').textContent.trim()).not.toBe('')
    }
    expect(root.querySelector('[data-view-navigation]').textContent).toContain(
      'Team room'
    )
  })

  test('Should fill the start form from a preset', async () => {
    const { root, page } = setUp()
    root.querySelector('[data-action="preset"][data-key="injection"]').click()
    await Promise.resolve()

    expect(root.querySelector('[data-form="start"]').elements.title.value).toBe(
      'Hedgerow funding checker: injection test'
    )
    expect(page.session.mission).toBeNull()
  })

  test('Should run a mission from the form, then work in every view', async () => {
    const { root, page, session, copied } = setUp()

    await startMission(root, page)
    await session.log.settled()
    expect(session.status).toBe('complete')
    expect(root.querySelector('[data-view]').textContent).toContain(
      'Handover pack ready'
    )

    for (const view of VIEWS) {
      await show(page, view.id)
      const actions = [...root.querySelectorAll('[data-view] [data-action]')]
        .map((element) => element.dataset.action)
        .filter((action, index, all) => all.indexOf(action) === index)
      for (const action of actions) {
        if (['new-mission', 'try', 'replay-play'].includes(action)) continue
        const element = root.querySelector(
          `[data-view] [data-action="${action}"]`
        )
        if (!element) continue
        await page.onClick({ target: element })
        await session.log.settled()
      }
    }

    expect(copied.length).toBeGreaterThan(0)
    expect(session.verification).not.toBeNull()
  })

  test('Should replay the record when the slider moves', async () => {
    const { root, page, session } = setUp()
    await startMission(root, page)
    await show(page, 'audit')

    const slider = root.querySelector('[data-input="replay-position"]')
    slider.value = '3'
    page.onInput({ target: slider })

    expect(session.replayPosition).toBe(3)
  })

  test('Should answer the prototype and show the result', async () => {
    const { root, page, session } = setUp()
    await startMission(root, page)
    await show(page, 'prototype')

    root.querySelector('[data-action="prototype-start"]').click()
    await Promise.resolve()
    for (const answer of ['yes', 'yes', 'yes', '150', 'no']) {
      const form = root.querySelector('[data-form="prototype"]')
      const input =
        form.querySelector(`input[name="answer"][value="${answer}"]`) ??
        form.querySelector('input[name="answer"]')
      if (input.type === 'radio') input.checked = true
      else input.value = answer
      await page.onSubmit({ target: form, preventDefault: () => {} })
    }

    expect(root.querySelector('[data-view]').textContent).toContain(
      'You may be able to get funding'
    )
    expect(session.prototype.page).toBe(5)
  })

  test('Should go to the evidence and back to the decision', async () => {
    const { root, page } = setUp()
    page.ui.hideQuestion = vi.fn()
    page.ui.showQuestion = vi.fn()

    page.peek('artefacts')
    expect(window.location.hash).toBe('#artefacts')
    expect(root.querySelector('[data-back-to-decision]').hidden).toBe(false)

    page.backToDecision()
    expect(page.ui.showQuestion).toHaveBeenCalled()
    expect(root.querySelector('[data-back-to-decision]').hidden).toBe(true)
  })

  test('Should try each of the suggested things', async () => {
    const { root, page, session } = setUp()
    await startMission(root, page)
    await show(page, 'mission')

    for (const button of [...root.querySelectorAll('[data-action="try"]')]) {
      const key = button.dataset.key
      const current = root.querySelector(
        `[data-action="try"][data-key="${key}"]`
      )
      if (current) await page.onClick({ target: current })
      await session.log.settled()
    }

    expect(Object.keys(session.tried).length).toBeGreaterThanOrEqual(3)
  })

  test('Should play the replay and stop at the last record', async () => {
    const { root, page, session } = setUp()
    await startMission(root, page)
    await session.log.settled()
    await show(page, 'audit')
    vi.useFakeTimers()

    session.replayPosition = null
    page.toggleReplay(10)
    expect(session.replayPosition).toBe(0)
    page.stopReplay()

    session.replayPosition = session.log.records.length - 4
    page.toggleReplay(10)
    vi.advanceTimersByTime(60)
    expect(session.replayPosition).toBe(session.log.records.length - 1)
    expect(page.replayTimer).toBeNull()

    page.toggleReplay(10)
    page.toggleReplay(10)
    expect(page.replayTimer).toBeNull()
    vi.useRealTimers()
  })

  test('Should count down the watch and remember open raw output', async () => {
    const { root, page, session } = setUp()
    root
      .querySelector('[data-view]')
      .insertAdjacentHTML(
        'beforeend',
        '<span data-watch-countdown></span><details data-raw-output="product-lead" open></details>'
      )
    session.watchUntil = session.clock.now() + 65000

    page.everySecond()
    page.onToggle({ target: root.querySelector('[data-raw-output]') })

    expect(root.querySelector('[data-watch-countdown]').textContent).toBe(
      '1:05'
    )
    expect(session.openRawOutput['product-lead']).toBe(true)
  })

  test('Should stop the working agent from the try list, or say none is working', async () => {
    const { page, session, toasts } = setUp()

    const button = document.createElement('button')
    button.dataset.action = 'try'
    button.dataset.key = 'stop'
    page.root.appendChild(button)
    await page.onClick({ target: button })
    expect(toasts.at(-1).text).toBe(
      'No agent is working this second. Try again in a moment.'
    )

    session.running.set('brief', {
      agent: {
        id: 'product-lead',
        name: 'Product lead',
        family: 'product',
        model: 'general'
      },
      controller: new AbortController()
    })
    await page.onClick({ target: button })
    expect(session.killSwitches.isOn('agent', 'product-lead')).toBe(true)
    expect(toasts.at(-1).text).toBe(
      "Restart Product lead from the Team room or Controls when you're ready"
    )
  })
})
