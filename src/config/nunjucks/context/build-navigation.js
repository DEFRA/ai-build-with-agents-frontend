const PAGES = [
  { text: 'Home', href: '/' },
  { text: 'Mission', href: '/mission' },
  { text: 'Workbench tour', href: '/workbench' }
]

export function buildNavigation(request) {
  return PAGES.map((page) => ({
    ...page,
    current: request?.path === page.href
  }))
}
