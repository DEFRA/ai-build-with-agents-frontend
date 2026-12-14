import { html } from '../../common/html.js'

export const STEP_NAMES = ['Write it', 'Test it', 'Publish it', 'Promote it']

export function formatTime(milliseconds, clock) {
  const date = new Date(clock.today().getTime() - (clock.now() - milliseconds))
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

export function levelTag(level) {
  const colours = {
    L2: 'govuk-tag--blue',
    L3: 'govuk-tag--green',
    L0: 'govuk-tag--grey'
  }
  return html`<strong
    class="govuk-tag ${colours[level] ?? 'govuk-tag--grey'}"
    title="Autonomy level"
    >${level}</strong
  >`
}

export function stepTracker(current, done = []) {
  return html`<ol class="app-steps">
    ${STEP_NAMES.map((name, index) => {
      const isDone = done.includes(index)
      return html`<li
        class="app-steps__item ${isDone ? 'app-steps__item--done' : ''} ${index === current ? 'app-steps__item--current' : ''}"
        ${index === current ? html`aria-current="step"` : ''}
      >
        <span class="app-steps__number" aria-hidden="true"
          >${isDone ? '✓' : index + 1}</span
        >${name}${isDone ? html`<span class="govuk-visually-hidden"> (done)</span>` : ''}
      </li>`
    })}
  </ol>`
}
