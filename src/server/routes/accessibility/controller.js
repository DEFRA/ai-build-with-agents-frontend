export const accessibilityController = {
  handler(_request, h) {
    return h.view('accessibility/index', {
      pageTitle: 'Accessibility statement'
    })
  }
}
