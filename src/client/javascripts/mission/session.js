import { AGENTS, PACES, STEPS } from './data.js'
import { AuditLog } from './audit-log.js'
import { KillSwitches } from './kill-switches.js'
import { SpendMeter } from './metering.js'
import { Tracer } from './trace.js'
import { PlatformGateway } from './platform-gateway.js'
import { personActor } from './actors.js'

/**
 * Everything the mission page knows, and the services it works through.
 * Services are passed in so tests can control time, randomness and people.
 */

export const WATCH_PERIOD_MS = 10 * 60 * 1000

export function createSession({ clock, hash, randomHex, sleep, random, ui }) {
  const session = {
    clock,
    hash,
    randomHex,
    sleep,
    random,
    ui,
    view: 'mission',
    pace: 'presenter',
    role: 'Product manager',
    levels: Object.fromEntries(AGENTS.map((agent) => [agent.id, agent.level])),
    killSwitches: new KillSwitches(),
    drills: [],
    redLineResults: {},
    tried: {},
    showAllRecords: false,
    selectedSpan: null,
    replayPosition: null,
    verification: null
  }
  resetMission(session, null)
  return session
}

/** Clears everything that belongs to one mission. */
export function resetMission(session, mission) {
  session.clock.restart()
  Object.assign(session, {
    mission,
    status: mission ? 'starting' : 'idle',
    phase: mission ? 'framing' : null,
    paused: false,
    pauseReason: '',
    narration: { text: mission ? 'The squad is getting ready.' : '', tone: '' },
    stepStatus: {},
    agentStatus: Object.fromEntries(AGENTS.map((agent) => [agent.id, 'idle'])),
    gateStatus: {},
    lastStepByAgent: {},
    artefacts: {},
    feedback: {},
    liveText: {},
    running: new Map(),
    reserved: 0,
    spend: new SpendMeter(),
    crossedThresholds: new Set(),
    budgetPauseLifted: false,
    alerts: [],
    approvals: [],
    reruns: [],
    evaluationCases: [],
    watchUntil: 0,
    merge: null,
    log: new AuditLog({ hash: session.hash, clock: session.clock }),
    tracer: new Tracer({ clock: session.clock, randomHex: session.randomHex }),
    rootSpan: null,
    phaseSpans: {},
    prototype: { page: -1, answers: {}, hasError: false },
    prototypeVersion: 0,
    prototypeReady: false,
    prototypeSeen: false,
    selectedSpan: null,
    replayPosition: null,
    verification: null
  })
  session.gateway = createGateway(session)
}

function createGateway(session) {
  return new PlatformGateway({
    situation: (agent) => ({
      killSwitches: session.killSwitches,
      watchExpired: Boolean(
        session.mission &&
        session.watchUntil &&
        session.clock.now() > session.watchUntil
      ),
      classification: session.mission?.classification ?? 'official',
      level: agent ? levelOf(session, agent) : null,
      budget: session.mission?.budget ?? null,
      spent: session.spend.pounds,
      reserved: session.reserved,
      budgetPauseLifted: session.budgetPauseLifted
    }),
    levelOf: (agent) => levelOf(session, agent),
    askPerson: (request) => session.ui.askPerson(request),
    log: logFor(session),
    tracer: session.tracer,
    notify: (level, text) => notify(session, level, text),
    person: () => person(session),
    onBudgetDecision: (answer, lifted) => {
      session.approvals.unshift({
        what: 'Budget past 90%',
        choice: answer.choice,
        reason: answer.reason,
        milliseconds: answer.milliseconds,
        at: session.clock.elapsed()
      })
      session.budgetPauseLifted = lifted
    }
  })
}

/** The audit log, with each record stamped with the current phase. */
export function logFor(session) {
  return {
    append: (entry) => {
      const record = session.log.append({ phase: session.phase, ...entry })
      session.ui.changed()
      return record
    }
  }
}

export function record(session, entry) {
  return logFor(session).append(entry)
}

export function agentById(id) {
  return AGENTS.find((agent) => agent.id === id)
}

export function stepById(id) {
  return STEPS.find((step) => step.id === id)
}

export function levelOf(session, agentOrId) {
  return session.levels[
    typeof agentOrId === 'string' ? agentOrId : agentOrId.id
  ]
}

export function person(session) {
  return personActor(session.role)
}

export function speedOf(session) {
  return PACES.find((pace) => pace.id === session.pace)?.speed ?? 1
}

export function narrate(session, text, tone = '') {
  session.narration = { text, tone }
  session.ui.changed()
}

export function notify(session, level, text) {
  session.alerts.unshift({ at: session.clock.elapsed(), level, text })
  const kinds = { warn: 'warning', err: 'error' }
  session.ui.toast(text, kinds[level] ?? '')
  session.ui.changed()
}

export function isRunning(session) {
  return session.status === 'running'
}
