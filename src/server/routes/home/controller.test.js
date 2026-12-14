import { load } from 'cheerio'

import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'

describe('#homeController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should show the home page without needing JavaScript', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/'
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.ok)
    expect($('h1').text().trim()).toBe(
      'A squad of AI agents, with people in charge'
    )
    expect($('main a[href="/mission"]').text().trim()).toBe('Watch a mission')
    expect(
      $('h2')
        .map((_index, heading) => $(heading).text().trim())
        .get()
    ).toEqual(
      expect.arrayContaining([
        'How it works',
        'Safe by design, not as an afterthought',
        'What comes next'
      ])
    )
  })

  test('Should use the Defra header, not the GOV.UK crown, and show no cookie banner', async () => {
    const { result } = await server.inject({ method: 'GET', url: '/' })
    const $ = load(result)

    expect($('.govuk-header')).toHaveLength(0)
    expect($('.app-header__organisation').text()).toBe(
      'Department for EnvironmentFood & Rural Affairs'
    )
    expect($('.app-header__crest').attr('alt')).toBe('')
    expect($('.app-header__service-name').text()).toBe('Build with Agents')
    expect($('.govuk-cookie-banner')).toHaveLength(0)
  })
})
