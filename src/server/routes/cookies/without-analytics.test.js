import { load } from 'cheerio'

import { createServer } from '#/server/server.js'

describe('Cookies without analytics', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should not show the cookie banner or the analytics choice when analytics is not set up', async () => {
    const { result } = await server.inject({ method: 'GET', url: '/cookies' })
    const $ = load(result)

    expect($('.govuk-cookie-banner')).toHaveLength(0)
    expect($('input[name="analytics"]')).toHaveLength(0)
    expect($('main').text()).toContain('We use cookies to make this site work.')
  })
})
