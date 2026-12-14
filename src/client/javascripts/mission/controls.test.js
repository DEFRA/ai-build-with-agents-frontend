import { createFakeSession } from '../test-helpers/fake-session.js'
import { watchMission, watchMissionForm, submitStartForm } from './actions.js'
import {
  toggleKillSwitch,
  runKillSwitchDrill,
  testRedLine,
  testInjection,
  changeLevel,
  takeSeat,
  rerunStep,
  raiseBudget,
  renewWatch,
  checkWatch,
  togglePause,
  redLineVerdict
} from './controls.js'
import { WATCH_PERIOD_MS } from './session.js'

const summaries = (session, type) =>
  session.log.records
    .filter((entry) => entry.type === type)
    .map((entry) => entry.summary)

describe('#controls', () => {
  test('Should stop a Design agent while it works, and refuse its family until the switch is off', async () => {
    const { session } = createFakeSession()
    let pressed = false
    session.ui.changed = () => {
      if (!pressed && session.liveText['user-researcher']) {
        pressed = true
        toggleKillSwitch(session, 'family', 'design')
      }
    }

    await watchMission(session)

    expect(summaries(session, 'step.stopped')[0]).toMatch(
      /^User researcher stopped \d+ ms after the kill switch$/
    )
    const refusals = session.log.records.filter(
      (entry) =>
        entry.type === 'gateway.decision' && entry.data.decision === 'deny'
    )
    expect(refusals[0].data.reason).toBe('kill switch on (Design family)')
  })

  test('Should ask before turning a kill switch off, and keep it on if asked to', async () => {
    let choice = 'keep'
    const { session, toasts } = createFakeSession({
      decide: () => ({ choice, reason: 'Fixed' })
    })

    await toggleKillSwitch(session, 'model', 'general')
    await toggleKillSwitch(session, 'model', 'general')
    expect(session.killSwitches.isOn('model', 'general')).toBe(true)

    choice = 'off'
    await toggleKillSwitch(session, 'model', 'general')
    expect(session.killSwitches.isOn('model', 'general')).toBe(false)
    expect(toasts.at(-1).text).toBe('Kill switch off: Model "general"')
  })

  test('Should stop the whole mission with its kill switch', async () => {
    const { session } = createFakeSession({
      decide: (request) => {
        if (request.gate) {
          toggleKillSwitch(session, 'mission')
          return { choice: 'stop', reason: 'Kill switch' }
        }
        return null
      }
    })

    await watchMission(session)

    expect(session.status).toBe('stopped')
    expect(summaries(session, 'kill.switch')).toContain(
      'Kill switch ON: This mission'
    )
  })

  test('Should run a kill switch drill', async () => {
    const { session } = createFakeSession()

    await runKillSwitchDrill(session)

    expect(session.drills).toHaveLength(1)
    expect(summaries(session, 'kill.drill')).toHaveLength(1)
  })

  test('Should test every red line, with and without a mission running', async () => {
    const { session, toasts } = createFakeSession()
    for (const number of [1, 2, 3, 4, 5, 6]) {
      await testRedLine(session, number)
    }
    expect(
      Object.values(session.redLineResults).filter((result) => !result.allow)
    ).toHaveLength(6)

    session.mission = {
      ...watchMissionForm(session),
      sponsor: 'Product manager'
    }
    session.status = 'running'
    await testRedLine(session, 5)
    expect(redLineVerdict(5, session.redLineResults[5])).toBe('In place')
    expect(toasts.at(-1).kind).toBe('success')
  })

  test('Should catch the hidden instruction test', async () => {
    const { session, toasts } = createFakeSession()

    await testInjection(session)

    expect(toasts.at(-1).text).toBe(
      'Injection caught: passed to a read-only agent as data, flagged and logged'
    )
  })

  test('Should promote and demote an agent with the right approvals', async () => {
    const { session } = createFakeSession({
      decide: () => ({ choice: 'yes', reason: 'Evidence is good', ticks: [] })
    })

    await changeLevel(session, 'developer', 1)
    expect(session.levels.developer).toBe('L2')
    await changeLevel(session, 'developer', -1)
    await changeLevel(session, 'developer', -1)
    expect(session.levels.developer).toBe('L0')
    await changeLevel(session, 'developer', -1)
    expect(session.levels.developer).toBe('L0')
  })

  test('Should let a person take the seat, refusing work that is not JSON', async () => {
    let work = 'not json'
    const { session, toasts } = createFakeSession({
      decide: (request) =>
        request.title.startsWith('Take the seat')
          ? { choice: 'save', reason: 'Clearer', fields: { artefact: work } }
          : null
    })
    await watchMission(session)

    await takeSeat(session, 'brief')
    expect(toasts.at(-1).kind).toBe('error')

    work = JSON.stringify({
      ...session.artefacts.brief.data,
      problem: 'Edited'
    })
    await takeSeat(session, 'brief')
    expect(session.artefacts.brief.data.problem).toBe('Edited')
    expect(summaries(session, 'seat.take')).toHaveLength(1)
  })

  test('Should re-run a step in the lab without replacing the record', async () => {
    const { session } = createFakeSession({
      decide: (request) =>
        request.title.startsWith('Re-run')
          ? { choice: 'run', fields: { model: 'fast' } }
          : null
    })
    await watchMission(session)
    const original = session.artefacts.brief

    await rerunStep(session, 'brief')

    expect(session.reruns).toHaveLength(1)
    expect(session.artefacts.brief).toBe(original)
  })

  test('Should double the budget with two approvals', async () => {
    const { session } = createFakeSession({
      decide: (request) =>
        request.title === 'Raise the mission budget'
          ? { choice: 'raise', reason: 'Worth it' }
          : null
    })
    session.mission = { ...watchMissionForm(session), budget: 0.2 }
    session.crossedThresholds = new Set([0.5])

    await raiseBudget(session)

    expect(session.mission.budget).toBe(0.4)
    expect(summaries(session, 'budget.change')[0]).toBe(
      'Budget raised from £0.200 to £0.400 with two approvals'
    )
  })

  test('Should pause when no one is on watch, and carry on when someone renews it', () => {
    const { session, clock } = createFakeSession()
    session.mission = watchMissionForm(session)
    session.status = 'running'
    session.watchUntil = clock.now() + WATCH_PERIOD_MS

    clock.advance(WATCH_PERIOD_MS + 1)
    checkWatch(session)
    expect(session.paused).toBe(true)

    renewWatch(session)
    expect(session.paused).toBe(false)

    togglePause(session)
    togglePause(session)
    expect(summaries(session, 'mission.resume')).toHaveLength(1)
  })

  test('Should ask once when spending passes 90% of the budget', async () => {
    const { session, asked } = createFakeSession()

    await submitStartForm(session, {
      ...watchMissionForm(session),
      budget: '0.24',
      pace: 'fast',
      role: 'Product manager'
    })

    expect(asked.filter((request) => /90%/.test(request.title))).toHaveLength(1)
    expect(
      session.approvals.some((approval) => approval.what === 'Budget past 90%')
    ).toBe(true)
  })
})
