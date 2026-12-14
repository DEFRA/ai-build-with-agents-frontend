import { createServer } from '#/server/server.js'
import { contentSecurityPolicyOptions } from './content-security-policy.js'

describe('#contentSecurityPolicy', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should set the CSP policy header', async () => {
    const resp = await server.inject({
      method: 'GET',
      url: '/'
    })

    expect(resp.headers['content-security-policy']).toBeDefined()
  })
})

describe('#contentSecurityPolicyOptions', () => {
  test('Should allow only the service itself when there is no analytics', () => {
    const options = contentSecurityPolicyOptions(false)

    expect(options.scriptSrc.some((source) => source.includes('google'))).toBe(
      false
    )
    expect(options.connectSrc).toEqual(['self', 'wss', 'data:'])
    expect(options.frameSrc).toEqual(['none'])
  })

  test("Should allow Google's hosts when analytics is set up", () => {
    const options = contentSecurityPolicyOptions(true)

    expect(options.scriptSrc).toContain('https://*.googletagmanager.com')
    expect(options.frameSrc).toEqual(['https://www.googletagmanager.com'])
  })
})
