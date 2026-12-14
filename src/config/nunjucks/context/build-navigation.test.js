import { buildNavigation } from './build-navigation.js'

describe('#buildNavigation', () => {
  test('Should list the three pages, with none current on another path', () => {
    expect(buildNavigation({ path: '/non-existent-path' })).toEqual([
      { current: false, text: 'Home', href: '/' },
      { current: false, text: 'Mission', href: '/mission' },
      { current: false, text: 'Workbench tour', href: '/workbench' }
    ])
  })

  test('Should mark the page being viewed as current', () => {
    expect(
      buildNavigation({ path: '/workbench' }).map((page) => page.current)
    ).toEqual([false, false, true])
  })
})
