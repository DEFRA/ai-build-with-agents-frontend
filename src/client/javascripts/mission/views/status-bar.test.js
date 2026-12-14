import { load } from 'cheerio'

import { createFakeSession } from '../../test-helpers/fake-session.js'
import { watchMissionForm } from '../actions.js'
import { statusBar } from './status-bar.js'

describe('#statusBar', () => {
  test('Should show only the scripted label before a mission starts', () => {
    const { session } = createFakeSession()
    const $ = load(String(statusBar(session)))

    expect($('.app-status-bar').text().trim()).toBe('Scripted example')
    expect($('.app-phase-progress')).toHaveLength(0)
  })

  test('Should show which phases are done, current and to come', () => {
    const { session } = createFakeSession()
    session.mission = { ...watchMissionForm(session), budget: 0.5 }
    session.status = 'running'
    session.phase = 'alpha'
    const $ = load(String(statusBar(session)))

    expect($('.app-phase-progress__phase--done')).toHaveLength(2)
    expect($('[aria-current="step"]').text()).toContain('Alpha')
    expect($('.app-phase-progress__phase--to-come')).toHaveLength(2)
    expect($('button[data-action="kill"]').text().trim()).toBe('Stop mission')
  })

  test('Should mark every phase done when the mission is complete', () => {
    const { session } = createFakeSession()
    session.mission = { ...watchMissionForm(session), budget: 0.5 }
    session.status = 'complete'
    session.phase = 'handover'
    const $ = load(String(statusBar(session)))

    expect($('.app-phase-progress__phase--done')).toHaveLength(5)
  })

  test('Should colour the spend bar by how much of the budget is used', () => {
    const { session } = createFakeSession()
    session.mission = { ...watchMissionForm(session), budget: 0.2 }
    session.status = 'running'

    for (const [spent, level] of [
      [0.05, 'ok'],
      [0.16, 'warning'],
      [0.19, 'danger']
    ]) {
      session.spend.pounds = spent
      expect(
        load(String(statusBar(session)))('.app-spend-meter').attr('class')
      ).toContain(level)
    }
  })
})
