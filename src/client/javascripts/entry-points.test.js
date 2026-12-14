// @vitest-environment jsdom
import { initMissionPage } from './mission/index.js'
import { initWorkbenchPage } from './workbench/index.js'

window.Element.prototype.scrollIntoView = vi.fn()

describe('Entry points', () => {
  test('Should start the mission page and answer its dialogs through the overlay', async () => {
    document.body.innerHTML = `<div data-module="app-mission">
      <div data-status-bar></div><div data-view-navigation></div><div data-view></div>
      <div data-dialog-overlay hidden><button data-dialog-stop hidden>Stop mission</button><div data-dialog></div></div>
      <button data-back-to-decision hidden>Back to the decision</button><div data-toasts></div>
    </div>`
    const { session, page, dialogs } = initMissionPage(
      document.querySelector('[data-module="app-mission"]')
    )

    expect(page.session).toBe(session)
    const answer = session.ui.askPerson({
      title: 'A question',
      body: 'Body',
      options: [{ id: 'ok', label: 'OK' }]
    })
    expect(dialogs.isOpen).toBe(true)
    session.ui.answerAllQuestions('ok', 'Done')
    expect((await answer).choice).toBe('ok')

    session.ui.toast('Hello')
    session.ui.navigate('audit')
    session.ui.hideQuestion()
    session.ui.showQuestion()
    session.ui.changed()
    expect(document.querySelector('[data-toasts]').textContent).toBe('Hello')
    expect(window.location.hash).toBe('#audit')
  })

  test('Should start the workbench page', () => {
    window.location.hash = ''
    document.body.innerHTML = `<div data-module="app-workbench"><div data-filters></div><div data-agent-list></div><div data-agent-page></div><div data-toasts></div></div>`

    const page = initWorkbenchPage(
      document.querySelector('[data-module="app-workbench"]')
    )

    expect(page.tour.level).toBe('L1')
    expect(document.querySelectorAll('[data-agent-list] a')).toHaveLength(16)
  })
})
