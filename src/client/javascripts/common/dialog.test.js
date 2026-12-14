// @vitest-environment jsdom
import { DialogQueue, dialogHtml } from './dialog.js'
import { html } from './html.js'

function setUp() {
  document.body.innerHTML = `<button id="before">Before</button>
    <div data-dialog-overlay hidden><div data-dialog></div></div>`
  document.querySelector('#before').focus()
  const overlay = document.querySelector('[data-dialog-overlay]')
  const onOpen = vi.fn()
  const onClose = vi.fn()
  let now = 0
  const clock = { now: () => now }
  const dialogs = new DialogQueue({ overlay, clock, onOpen, onClose })
  return {
    overlay,
    dialogs,
    onOpen,
    onClose,
    wait: (milliseconds) => (now += milliseconds)
  }
}

const REQUEST = {
  title: 'Gate 0 · Approve the mission brief',
  body: 'Read the brief.',
  options: [
    { id: 'approve', label: 'Approve' },
    { id: 'stop', label: 'Stop the mission', kind: 'stop' }
  ],
  reasonRequiredFor: ['stop']
}

function press(overlay, choice) {
  const form = overlay.querySelector('form')
  const button = form.querySelector(`button[value="${choice}"]`)
  const event = new Event('submit', { cancelable: true })
  event.submitter = button
  form.dispatchEvent(event)
}

describe('#DialogQueue', () => {
  test('Should show a dialog, focus its first button and answer with the time taken', async () => {
    const { overlay, dialogs, onOpen, onClose, wait } = setUp()
    const answer = dialogs.ask(REQUEST)

    expect(overlay.hidden).toBe(false)
    expect(onOpen).toHaveBeenCalled()
    expect(document.activeElement.textContent.trim()).toBe('Approve')
    expect(overlay.textContent).toContain('(required to stop the mission)')

    wait(2500)
    press(overlay, 'approve')

    expect(await answer).toEqual({
      choice: 'approve',
      reason: '',
      fields: {},
      milliseconds: 2500
    })
    expect(overlay.hidden).toBe(true)
    expect(onClose).toHaveBeenCalled()
    expect(document.activeElement.id).toBe('before')
  })

  test('Should keep the dialog open until a required reason is given', async () => {
    const { overlay, dialogs } = setUp()
    const answer = dialogs.ask(REQUEST)

    press(overlay, 'stop')
    expect(overlay.querySelector('[data-dialog-error]').textContent).toBe(
      'Give a reason. It goes into the audit record.'
    )
    expect(dialogs.isOpen).toBe(true)

    overlay.querySelector('textarea').value = 'Not needed'
    press(overlay, 'stop')
    expect((await answer).reason).toBe('Not needed')
  })

  test('Should need every tick box for an option that needs both approvals', async () => {
    const { overlay, dialogs } = setUp()
    const answer = dialogs.ask({
      ...REQUEST,
      reasonRequiredFor: [],
      ticks: ['Budget holder', 'Second approver'],
      ticksRequiredFor: ['approve']
    })

    press(overlay, 'approve')
    expect(overlay.querySelector('[data-dialog-error]').textContent).toBe(
      'Both approvals are needed.'
    )

    overlay
      .querySelectorAll('input[name="tick"]')
      .forEach((tick) => (tick.checked = true))
    press(overlay, 'approve')
    expect((await answer).choice).toBe('approve')
  })

  test('Should show queued dialogs one at a time, and answer them all at once', async () => {
    const { overlay, dialogs } = setUp()
    const first = dialogs.ask(REQUEST)
    const second = dialogs.ask({ ...REQUEST, title: 'Second' })

    expect(overlay.querySelectorAll('h2')).toHaveLength(1)
    dialogs.answerAll('stop', 'Mission stopped')

    expect((await first).choice).toBe('stop')
    expect((await second).reason).toBe('Mission stopped')
    expect(dialogs.isOpen).toBe(false)
  })

  test('Should hide and reveal the open dialog', () => {
    const { overlay, dialogs } = setUp()
    dialogs.ask(REQUEST)

    dialogs.hide()
    expect(overlay.hidden).toBe(true)
    dialogs.reveal()
    expect(overlay.hidden).toBe(false)
  })

  test('Should keep Tab inside the dialog', () => {
    const { overlay, dialogs } = setUp()
    dialogs.ask({ ...REQUEST, reason: false })
    const buttons = overlay.querySelectorAll('button')

    buttons[buttons.length - 1].focus()
    overlay.dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true })
    )
    expect(document.activeElement).toBe(buttons[0])

    overlay.dispatchEvent(
      new window.KeyboardEvent('keydown', {
        key: 'Tab',
        shiftKey: true,
        bubbles: true
      })
    )
    expect(document.activeElement).toBe(buttons[buttons.length - 1])

    overlay.dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
    )
    expect(document.activeElement).toBe(buttons[buttons.length - 1])
  })

  test('Should ignore a submit with no choice or no open dialog', () => {
    const { dialogs } = setUp()

    expect(() => dialogs.submit('approve')).not.toThrow()
  })
})

describe('#dialogHtml', () => {
  test('Should escape a text body, keep a safe HTML body, and add fields', () => {
    const escaped = String(dialogHtml({ ...REQUEST, body: '<b>bold</b>' }))
    const safe = String(
      dialogHtml({
        ...REQUEST,
        body: html`<b>bold</b>`,
        fields: [{ name: 'model', html: '<select name="model"></select>' }],
        reasonRequiredFor: []
      })
    )

    expect(escaped).toContain('&lt;b&gt;')
    expect(safe).toContain('<b>bold</b>')
    expect(safe).toContain('<select name="model">')
    expect(safe).toContain('(optional)')
  })
})
