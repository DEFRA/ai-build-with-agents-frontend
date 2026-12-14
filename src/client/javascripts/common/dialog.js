import { html, raw } from './html.js'

/**
 * The modal dialog used for every decision a person makes. Requests queue and
 * show one at a time. `ask` resolves with the choice, the reason, any field
 * values and how long the person took.
 */
export class DialogQueue {
  constructor({ overlay, clock, onOpen = () => {}, onClose = () => {} }) {
    this.overlay = overlay
    this.clock = clock
    this.onOpen = onOpen
    this.onClose = onClose
    this.queue = []
    this.current = null
    overlay.addEventListener('keydown', (event) => this.keepFocusInside(event))
  }

  /** Tab and Shift+Tab stay within the open dialog. */
  keepFocusInside(event) {
    if (event.key !== 'Tab' || !this.current) return
    const focusable = [
      ...this.overlay.querySelectorAll(
        'button:not([hidden]), input, select, textarea, a[href]'
      )
    ].filter((element) => !element.closest('[hidden]'))
    const first = focusable[0]
    const last = focusable.at(-1)
    const active = this.overlay.ownerDocument.activeElement
    if (event.shiftKey && active === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  ask(request) {
    return new Promise((resolve) => {
      this.queue.push({ request, resolve })
      this.showNext()
    })
  }

  get isOpen() {
    return this.current !== null
  }

  /** Answers the open dialog and every queued one with the same choice. */
  answerAll(choice, reason = '') {
    const answer = { choice, reason, fields: {}, milliseconds: 0 }
    this.queue.splice(0).forEach(({ resolve }) => resolve(answer))
    if (this.current) {
      const { resolve } = this.current
      this.close()
      resolve(answer)
    }
  }

  hide() {
    this.overlay.hidden = true
  }

  reveal() {
    this.overlay.hidden = false
    this.focusFirstButton()
  }

  showNext() {
    if (this.current || !this.queue.length) {
      return
    }
    this.current = { ...this.queue.shift(), openedAt: this.clock.now() }
    this.returnFocusTo = this.overlay.ownerDocument.activeElement
    this.render(this.current.request)
    this.overlay.hidden = false
    this.onOpen()
    this.focusFirstButton()
  }

  render(request) {
    const dialog = this.overlay.querySelector('[data-dialog]')
    dialog.className = `app-dialog${request.tone ? ' app-dialog--' + request.tone : ''}${request.wide ? ' app-dialog--wide' : ''}`
    dialog.innerHTML = String(dialogHtml(request))
    dialog.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault()
      this.submit(event.submitter?.value)
    })
  }

  submit(choice) {
    if (!this.current || !choice) {
      return
    }
    const { request, resolve, openedAt } = this.current
    const form = this.overlay.querySelector('[data-dialog] form')
    const reason = (form.elements.reason?.value ?? '').trim()
    const problem = problemWith(request, choice, reason, form)
    if (problem) {
      const error = form.querySelector('[data-dialog-error]')
      error.hidden = false
      error.textContent = problem
      return
    }
    const fields = Object.fromEntries(
      (request.fields ?? []).map((field) => [
        field.name,
        form.elements[field.name].value
      ])
    )
    this.close()
    resolve({
      choice,
      reason,
      fields,
      milliseconds: Math.round(this.clock.now() - openedAt)
    })
    this.showNext()
  }

  close() {
    this.current = null
    this.overlay.hidden = true
    this.onClose()
    this.returnFocusTo?.focus?.()
  }

  focusFirstButton() {
    this.overlay.querySelector('[data-dialog] button')?.focus()
  }
}

function problemWith(request, choice, reason, form) {
  if ((request.reasonRequiredFor ?? []).includes(choice) && !reason) {
    return 'Give a reason. It goes into the audit record.'
  }
  const ticks = [...form.querySelectorAll('input[name="tick"]')]
  if (
    (request.ticksRequiredFor ?? []).includes(choice) &&
    ticks.some((tick) => !tick.checked)
  ) {
    return 'Both approvals are needed.'
  }
  return null
}

function reasonHint(request) {
  const needed = request.reasonRequiredFor ?? []
  if (!needed.length) {
    return '(optional)'
  }
  const labels = needed.map(
    (id) => request.options.find((option) => option.id === id)?.label ?? id
  )
  return `(required to ${labels.join(' or ').toLowerCase()})`
}

export function dialogHtml(request) {
  return html`<h2 class="govuk-heading-m" id="app-dialog-title">
      ${request.title}
    </h2>
    <form novalidate>
      <div class="app-dialog__body">
        ${typeof request.body === 'string' ? html`<p class="govuk-body">${request.body}</p>` : request.body}
      </div>
      ${(request.fields ?? []).map((field) => raw(field.html))}
      ${
        request.reason === false
          ? ''
          : html`<div class="govuk-form-group">
              <label class="govuk-label" for="app-dialog-reason"
                >${request.reasonLabel ?? 'Reason'}
                <span class="govuk-hint govuk-!-display-inline"
                  >${reasonHint(request)}</span
                ></label
              >
              <textarea
                class="govuk-textarea"
                id="app-dialog-reason"
                name="reason"
                rows="3"
              ></textarea>
            </div>`
      }
      ${
        request.ticks
          ? html`<div
              class="govuk-checkboxes govuk-checkboxes--small govuk-!-margin-bottom-4"
            >
              ${request.ticks.map(
                (tick, index) =>
                  html`<div class="govuk-checkboxes__item">
                    <input
                      class="govuk-checkboxes__input"
                      id="app-dialog-tick-${index}"
                      name="tick"
                      type="checkbox"
                    />
                    <label
                      class="govuk-label govuk-checkboxes__label"
                      for="app-dialog-tick-${index}"
                      >${tick}</label
                    >
                  </div>`
              )}
            </div>`
          : ''
      }
      <p class="govuk-error-message" data-dialog-error hidden></p>
      <div class="govuk-button-group">
        ${request.options.map(
          (option) =>
            html`<button
              class="govuk-button${option.kind === 'secondary' ? ' govuk-button--secondary' : ''}${option.kind === 'stop' ? ' govuk-button--warning' : ''}"
              name="choice"
              value="${option.id}"
            >
              ${option.label}
            </button>`
        )}
      </div>
    </form>`
}
