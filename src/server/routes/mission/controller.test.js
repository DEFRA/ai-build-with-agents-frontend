import { load } from 'cheerio'

import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { scriptedRecord } from './controller.js'

describe('#missionController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should show the scripted notice and the mission app', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/mission'
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.ok)
    expect($('.govuk-inset-text').text()).toContain(
      'This is a scripted example.'
    )
    expect($('[data-module="app-mission"]')).toHaveLength(1)
  })

  test('Should show the whole scripted mission without JavaScript', async () => {
    const { result } = await server.inject({ method: 'GET', url: '/mission' })
    const $ = load(result)

    expect($('[data-view] h2')).toHaveLength(5)
    expect($('[data-view] .govuk-summary-list__row')).toHaveLength(16)
    expect($('[data-view]').text()).toContain('10 green, 5 amber, 0 red')
  })

  test('Should build a record of every step that makes something', () => {
    const record = scriptedRecord()

    expect(record.map((phase) => phase.name)).toEqual([
      'Framing',
      'Discovery',
      'Alpha',
      'Beta',
      'Assessment'
    ])
    expect(record[2].steps[0]).toEqual({
      title: 'Rules as code',
      agent: 'Rules-as-code drafter',
      summary: '5 questions, 5 rules, 4 tests'
    })
  })
})
