// @vitest-environment jsdom
import cookies from './cookies.js'

const BANNER = `<form><div class="js-cookies-banner"><div class="js-cookies-container" data-crumb="token" data-gtm-key="GTM-TEST0000">
  <div class="js-question-banner">
    <button class="js-cookies-button-accept">Accept</button><button class="js-cookies-button-reject">Reject</button>
  </div>
  <div class="js-cookies-accepted" hidden><button class="js-hide">Hide</button></div>
  <div class="js-cookies-rejected" hidden><button class="js-hide">Hide</button></div>
</div></div></form>`

function fakeRequests(status) {
  const sent = []
  class FakeRequest {
    open(method, url) {
      Object.assign(this, { method, url })
    }

    setRequestHeader() {}

    send(body) {
      sent.push({ url: this.url, body: JSON.parse(body) })
      this.status = status
      if (status === 0) this.onerror()
      else this.onload()
    }
  }
  globalThis.XMLHttpRequest = FakeRequest
  return sent
}

describe('#cookies', () => {
  beforeEach(() => {
    document.head.innerHTML = ''
    document.cookie = '_ga=1;path=/'
  })

  test('Should accept analytics, load the tag manager and send the choice', () => {
    document.body.innerHTML = BANNER
    const sent = fakeRequests(200)
    cookies.init()

    document.querySelector('.js-cookies-button-accept').click()

    expect(document.querySelector('.js-cookies-accepted').hidden).toBe(false)
    expect(document.head.querySelector('script').src).toContain('GTM-TEST0000')
    expect(sent[0].body).toEqual({
      analytics: true,
      async: true,
      crumb: 'token'
    })

    document.querySelector('.js-cookies-accepted .js-hide').click()
    expect(document.querySelector('.js-cookies-banner').hidden).toBe(true)
  })

  test('Should reject analytics, delete their cookies and fall back to the form if the request fails', () => {
    document.body.innerHTML = BANNER
    fakeRequests(500)
    const submit = vi
      .spyOn(window.HTMLFormElement.prototype, 'submit')
      .mockImplementation(() => {})
    cookies.init()

    document.querySelector('.js-cookies-button-reject').click()
    document
      .querySelector('.js-cookies-rejected')
      .dispatchEvent(new Event('blur'))
    document.querySelector('.js-cookies-rejected .js-hide').click()

    expect(document.cookie).not.toContain('_ga=1')
    expect(submit).toHaveBeenCalled()
    submit.mockRestore()
  })

  test('Should fall back to the form when the network fails', () => {
    document.body.innerHTML = BANNER
    fakeRequests(0)
    const submit = vi
      .spyOn(window.HTMLFormElement.prototype, 'submit')
      .mockImplementation(() => {})
    cookies.init()

    document.querySelector('.js-cookies-button-accept').click()

    expect(submit).toHaveBeenCalled()
    submit.mockRestore()
  })

  test('Should remove stale analytics cookies when there is no banner and no tag manager', () => {
    document.body.innerHTML = '<main></main>'
    cookies.init()

    expect(document.cookie).not.toContain('_ga=1')
  })

  test('Should reload a page restored from the back-forward cache', () => {
    document.body.innerHTML = '<main></main>'
    const reload = vi.fn()
    const location = globalThis.location
    Object.defineProperty(globalThis, 'location', {
      value: { ...location, reload, hostname: 'localhost' },
      configurable: true
    })
    cookies.setupBfcacheGuard()

    const event = new Event('pageshow')
    event.persisted = true
    globalThis.dispatchEvent(event)

    expect(reload).toHaveBeenCalled()
    Object.defineProperty(globalThis, 'location', {
      value: location,
      configurable: true
    })
  })
})
