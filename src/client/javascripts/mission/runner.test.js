import { createFakeSession } from '../test-helpers/fake-session.js'
import {
  watchMission,
  watchMissionForm,
  submitStartForm,
  PRESETS
} from './actions.js'
import { redLineRefusal, stopDateFrom, flagFastDecision } from './runner.js'
import { verifyChain } from './audit-log.js'

function recordsOf(session, type) {
  return session.log.records.filter((entry) => entry.type === type)
}

describe('#runner', () => {
  test('Should run the scripted mission to the end when every gate is approved', async () => {
    const { session, asked } = createFakeSession()

    await watchMission(session)
    await session.log.settled()

    expect(session.status).toBe('complete')
    expect(Object.keys(session.artefacts)).toHaveLength(16)
    expect(session.merge.how).toBe('L1: a person merged')
    expect(asked.map((request) => request.title)).toEqual(
      expect.arrayContaining([
        'Gate 0 · Approve the mission brief',
        'Merge PR #1 as a person?',
        'Decision · Scale, iterate or bin'
      ])
    )
    expect(session.spend.pounds).toBeCloseTo(0.224, 2)
    expect(await verifyChain(session.log.records, session.hash)).toMatchObject({
      ok: true
    })
  })

  test('Should stop at a gate when the person stops the mission', async () => {
    const { session } = createFakeSession({
      decide: (request) =>
        request.gate
          ? { choice: 'stop', reason: 'Not needed', milliseconds: 4000 }
          : null
    })

    await watchMission(session)

    expect(session.status).toBe('stopped')
    expect(recordsOf(session, 'gate.decision')).toHaveLength(1)
  })

  test('Should send a phase back when the person asks to iterate, then carry on', async () => {
    let iterated = false
    const { session } = createFakeSession({
      decide: (request) => {
        if (request.gate && !iterated) {
          iterated = true
          return {
            choice: 'iterate',
            reason: 'Add tenants',
            milliseconds: 4000
          }
        }
        return null
      }
    })

    await watchMission(session)

    expect(session.status).toBe('complete')
    expect(session.feedback.framing).toBe('Add tenants')
  })

  test('Should hard stop at the assessment with a £0.20 budget', async () => {
    const { session, asked } = createFakeSession()

    await submitStartForm(session, {
      ...watchMissionForm(session),
      budget: '0.2',
      pace: 'fast',
      role: 'Product manager'
    })

    const refusals = recordsOf(session, 'gateway.decision').filter(
      (entry) => entry.data.decision === 'deny'
    )
    expect(refusals[0].summary).toContain(
      'hard stop: this call would pass the budget'
    )
    const lastGate = asked
      .at(-1)
      .body.toString()
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
    expect(lastGate).toContain(
      'Not finished: Mock service assessment, Retrospective. Iterate to try again.'
    )
    expect([...session.crossedThresholds]).toEqual([0.5, 0.75])
  })

  test('Should flag hidden instructions in the evidence', async () => {
    const { session, toasts } = createFakeSession()

    await submitStartForm(session, {
      ...watchMissionForm(session),
      ...PRESETS.injection,
      pace: 'fast',
      role: 'Product manager'
    })

    expect(recordsOf(session, 'injection.detected')).toHaveLength(1)
    expect(toasts.some((toast) => toast.kind === 'warning')).toBe(true)
  })

  test('Should refuse a mission that breaks a red line', async () => {
    const { session, toasts } = createFakeSession()

    await submitStartForm(session, {
      ...watchMissionForm(session),
      ...PRESETS['red-line'],
      pace: 'fast',
      role: 'Product manager'
    })

    expect(session.status).toBe('refused')
    expect(recordsOf(session, 'mission.refused')[0].summary).toContain(
      'red line 6'
    )
    expect(toasts.at(-1).kind).toBe('error')
  })

  test('Should warn that the scripted example ignores a new problem', async () => {
    const { session, toasts } = createFakeSession({
      decide: (request) =>
        request.gate ? { choice: 'stop', reason: 'x' } : null
    })

    await submitStartForm(session, {
      ...watchMissionForm(session),
      title: 'Something else',
      pace: 'fast',
      role: 'Product manager'
    })

    expect(toasts[0].text).toBe(
      'The scripted example always plays the hedgerow mission.'
    )
  })

  test('Should refuse a mission without a stop date', () => {
    const mission = {
      classification: 'official',
      problem: 'Hedgerows',
      evidence: '',
      stopCriteria: 'Stop if slower',
      stopDate: '7 March 2027'
    }

    expect(redLineRefusal({ ...mission, stopDate: '' }).summary).toContain(
      'red line 5'
    )
    expect(redLineRefusal(mission)).toBeNull()
    expect(
      redLineRefusal({ ...mission, evidence: 'CPH 12/345/6789' }).rule
    ).toBe('red-line-6')
  })

  test('Should set the stop date 12 weeks ahead', () => {
    expect(
      stopDateFrom(new Date('2026-12-13T00:00:00Z')).toISOString().slice(0, 10)
    ).toBe('2027-03-07')
  })

  test('Should flag a decision made in under one and a half seconds', async () => {
    const { session } = createFakeSession()

    flagFastDecision(session, { milliseconds: 900 })
    flagFastDecision(session, { milliseconds: 3000 })

    expect(session.alerts).toHaveLength(1)
  })
})
