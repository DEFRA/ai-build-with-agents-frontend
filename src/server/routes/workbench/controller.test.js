import { load } from 'cheerio'

import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'

describe('#workbenchController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should show the tour notice and, without JavaScript, the agent and its tests', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/workbench'
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.ok)
    expect($('.govuk-inset-text').text()).toContain(
      'This tour uses pre-set answers.'
    )
    expect($('[data-agent-page] .govuk-summary-list__row')).toHaveLength(5)
    expect($('[data-agent-page]').text()).toContain('Must mention: Enter')
  })
})
