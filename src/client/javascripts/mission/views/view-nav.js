import { VIEWS } from '../data.js'
import { html } from '../../common/html.js'

function badge(session, viewId) {
  if (viewId === 'artefacts' && Object.keys(session.artefacts).length) {
    return Object.keys(session.artefacts).length
  }
  if (viewId === 'audit' && session.log.records.length) {
    return session.log.records.length
  }
  if (viewId === 'prototype' && session.prototypeReady) return 'ready'
  return null
}

export function viewNavigation(session) {
  return html`<nav class="app-view-nav" aria-label="Mission views">
    <ul class="app-view-nav__list">
      ${VIEWS.map((view) => {
        const count = badge(session, view.id)
        return html`<li class="app-view-nav__item">
          <a
            class="govuk-link govuk-link--no-visited-state app-view-nav__link"
            href="#${view.id}"
            ${session.view === view.id ? html`aria-current="page"` : ''}
            >${view.label}${count === null ? '' : html` <span class="app-view-nav__badge${count === 'ready' ? ' app-view-nav__badge--ready' : ''}">${count}</span>`}</a
          >
        </li>`
      })}
    </ul>
  </nav>`
}
