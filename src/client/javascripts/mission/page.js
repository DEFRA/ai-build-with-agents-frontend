import { VIEWS } from './data.js'
import { missionView } from './views/mission-view.js'
import { teamView } from './views/team-view.js'
import { artefactsView } from './views/artefacts-view.js'
import { prototypeView } from './views/prototype-view.js'
import { traceView } from './views/trace-view.js'
import { auditView } from './views/audit-view.js'
import { costView } from './views/cost-view.js'
import { controlsView } from './views/controls-view.js'
import { registerView } from './views/register-view.js'
import { statusBar } from './views/status-bar.js'
import { viewNavigation } from './views/view-nav.js'
import { activeInputs } from './views/mission-view.js'
import { STEPS } from './data.js'
import {
  ACTIONS,
  submitStartForm,
  answerPrototypeQuestion,
  PRESETS
} from './actions.js'
import { checkWatch } from './controls.js'
import { formatCountdown } from '../common/format.js'

/**
 * Connects the mission session to the page: renders the active view, routes
 * by the URL hash, and passes clicks and form submissions to the actions.
 */

const RENDERERS = {
  mission: missionView,
  team: teamView,
  artefacts: artefactsView,
  prototype: prototypeView,
  trace: traceView,
  audit: auditView,
  cost: costView,
  controls: controlsView,
  register: registerView
}

/** Views that hold forms are only redrawn when what they show changes. */
const FORM_SIGNATURES = {
  mission: (session) =>
    session.mission && session.status !== 'refused'
      ? null
      : `start:${session.status}:${session.log.records.length}`,
  prototype: (session) =>
    `${session.prototypeVersion}:${JSON.stringify(session.prototype)}`
}

export function viewFromHash(hash) {
  const id = hash.replace('#', '')
  return VIEWS.some((view) => view.id === id) ? id : 'mission'
}

export class MissionPage {
  constructor(root, session) {
    this.root = root
    this.session = session
    this.document = root.ownerDocument
    this.window = this.document.defaultView
    this.parts = {
      statusBar: root.querySelector('[data-status-bar]'),
      navigation: root.querySelector('[data-view-navigation]'),
      view: root.querySelector('[data-view]'),
      backToDecision: root.querySelector('[data-back-to-decision]')
    }
    this.renderPending = false
    this.lastSignature = null
    this.replayTimer = null
  }

  start() {
    this.root.addEventListener('click', (event) => this.onClick(event))
    this.root.addEventListener('submit', (event) => this.onSubmit(event))
    this.root.addEventListener('input', (event) => this.onInput(event))
    this.root.addEventListener('toggle', (event) => this.onToggle(event), true)
    this.window.addEventListener('hashchange', () => this.route())
    this.window.addEventListener('resize', () => this.drawHandoffLines())
    this.window.setInterval(() => this.everySecond(), 1000)
    this.route()
  }

  route() {
    this.session.view = viewFromHash(this.window.location.hash)
    if (this.session.view === 'prototype') {
      this.session.prototypeReady = false
      this.session.prototypeSeen = true
    }
    this.render({ force: true })
  }

  changed() {
    if (this.renderPending) return
    this.renderPending = true
    this.window.requestAnimationFrame(() => this.render())
  }

  render({ force = false } = {}) {
    this.renderPending = false
    const { session } = this
    this.parts.statusBar.innerHTML = String(statusBar(session))
    this.parts.navigation.innerHTML = String(viewNavigation(session))
    const signature = FORM_SIGNATURES[session.view]?.(session) ?? null
    if (!force && signature !== null && signature === this.lastSignature) return
    this.lastSignature = signature
    const focus = this.rememberFocus()
    const feedScroll =
      this.parts.view.querySelector('[data-feed]')?.scrollTop ?? 0
    this.parts.view.innerHTML = String(RENDERERS[session.view](session))
    this.applyMeasurements()
    const feed = this.parts.view.querySelector('[data-feed]')
    if (feed) feed.scrollTop = feedScroll
    this.restoreFocus(focus)
    if (session.view === 'mission') this.drawHandoffLines()
    this.showNewMission()
  }

  /** When a mission starts, bring its top into view, as the start form sits far down the page. */
  showNewMission() {
    const missionId = this.session.mission?.id ?? null
    if (missionId === this.shownMissionId) return
    this.shownMissionId = missionId
    if (missionId && this.session.view === 'mission') {
      this.parts.statusBar.scrollIntoView({ block: 'start' })
    }
  }

  /** Widths and positions set from script, as the CSP allows no inline styles. */
  applyMeasurements() {
    for (const element of this.root.querySelectorAll('[data-width]')) {
      element.style.width = `${element.dataset.width}%`
    }
    for (const element of this.root.querySelectorAll('[data-left]')) {
      element.style.left = `${element.dataset.left}%`
    }
    for (const element of this.root.querySelectorAll('[data-indent]')) {
      element.style.paddingInlineStart = `${Number(element.dataset.indent) * 12}px`
    }
  }

  rememberFocus() {
    const active = this.document.activeElement
    if (!active || !this.parts.view.contains(active)) return null
    if (active.id) return `#${active.id}`
    if (active.dataset.action) {
      return `[data-action="${active.dataset.action}"]${active.dataset.key ? `[data-key="${active.dataset.key}"]` : ''}${active.dataset.scope ? `[data-scope="${active.dataset.scope}"]` : ''}`
    }
    return null
  }

  restoreFocus(selector) {
    if (selector) this.parts.view.querySelector(selector)?.focus()
  }

  drawHandoffLines() {
    const lanes = this.parts.view.querySelector('[data-lanes]')
    const svg = this.parts.view.querySelector('[data-links]')
    if (!lanes || !svg || !lanes.getBoundingClientRect) return
    const box = lanes.getBoundingClientRect()
    svg.setAttribute('width', lanes.scrollWidth)
    svg.setAttribute('height', lanes.scrollHeight)
    const at = (element) => {
      const rect = element.getBoundingClientRect()
      return {
        left: rect.left - box.left,
        right: rect.right - box.left,
        middle: rect.top - box.top + rect.height / 2
      }
    }
    const paths = []
    const sources = activeInputs(this.session)
    for (const step of STEPS.filter(
      (item) => this.session.stepStatus[item.id] === 'working'
    )) {
      const target = this.parts.view.querySelector(`#app-step-${step.id}`)
      if (!target) continue
      const to = at(target)
      for (const inputId of step.isMerge ? ['build', 'check'] : step.inputs) {
        const source =
          sources.has(inputId) &&
          this.parts.view.querySelector(`#app-step-${inputId}`)
        if (!source) continue
        const from = at(source)
        const colour = this.window.getComputedStyle(source).borderTopColor
        const bend = Math.max(30, (to.left - from.right) / 2)
        const path =
          from.right < to.left - 8
            ? `M${from.right},${from.middle} C${from.right + bend},${from.middle} ${to.left - bend},${to.middle} ${to.left},${to.middle}`
            : `M${from.left},${from.middle} C${from.left - 16},${from.middle} ${to.left - 16},${to.middle} ${to.left},${to.middle}`
        paths.push(
          `<path class="app-lanes__link" d="${path}" stroke="${colour}"/><circle cx="${to.left}" cy="${to.middle}" r="4.5" fill="${colour}"/>`
        )
      }
    }
    svg.innerHTML = paths.join('')
  }

  async onClick(event) {
    const button = event.target.closest('[data-action]')
    if (!button || !this.root.contains(button)) return
    const { action, key, scope, direction } = button.dataset
    if (action === 'preset') return this.applyPreset(key)
    if (action === 'peek') return this.peek(key)
    if (action === 'back-to-decision') return this.backToDecision()
    await ACTIONS[action]?.(this.session, { key, scope, direction })
    this.render({ force: true })
  }

  async onSubmit(event) {
    const form = event.target.closest('[data-form]')
    if (!form) return
    event.preventDefault()
    const values = Object.fromEntries(new FormData(form))
    if (form.dataset.form === 'start') {
      const started = submitStartForm(this.session, values)
      this.render({ force: true })
      await started
    } else if (form.dataset.form === 'prototype') {
      answerPrototypeQuestion(this.session, values.answer)
    }
    this.render({ force: true })
  }

  onInput(event) {
    if (event.target.dataset.input === 'replay-position') {
      this.session.replayPosition = Number(event.target.value)
      this.render({ force: true })
    }
  }

  onToggle(event) {
    const details = event.target
    if (details.dataset?.rawOutput) {
      this.session.openRawOutput = {
        ...this.session.openRawOutput,
        [details.dataset.rawOutput]: details.open
      }
    }
  }

  applyPreset(name) {
    const form = this.root.querySelector('[data-form="start"]')
    for (const [field, value] of Object.entries(PRESETS[name])) {
      form.elements[field].value = value
    }
  }

  peek(view) {
    this.ui.hideQuestion()
    this.parts.backToDecision.hidden = false
    this.ui.navigate(view)
  }

  backToDecision() {
    this.parts.backToDecision.hidden = true
    this.ui.showQuestion()
  }

  everySecond() {
    const countdown = this.root.querySelector('[data-watch-countdown]')
    if (countdown) {
      countdown.textContent = formatCountdown(
        this.session.watchUntil - this.session.clock.now()
      )
    }
    checkWatch(this.session)
  }

  toggleReplay(interval) {
    if (this.replayTimer) {
      this.stopReplay()
      return
    }
    const last = this.session.log.records.length - 1
    if (
      this.session.replayPosition === null ||
      this.session.replayPosition >= last
    ) {
      this.session.replayPosition = 0
    }
    this.startReplay(interval)
  }

  startReplay(interval) {
    this.stopReplay()
    this.session.replayTimer = true
    this.replayTimer = this.window.setInterval(() => {
      if (this.session.replayPosition >= this.session.log.records.length - 1) {
        this.stopReplay()
      } else {
        this.session.replayPosition++
      }
      this.render({ force: true })
    }, interval)
  }

  stopReplay() {
    this.window.clearInterval(this.replayTimer)
    this.replayTimer = null
    this.session.replayTimer = false
  }
}
