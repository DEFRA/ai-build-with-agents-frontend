import {
  CHECK_LABELS,
  CONTENT_DESIGNER,
  TESTS
} from '#/client/javascripts/workbench/data.js'

/**
 * The workbench tour. The tour runs in the browser; without JavaScript the
 * page shows the content designer and its tests.
 */
export const workbenchController = {
  handler(_request, h) {
    return h.view('workbench/index', {
      pageTitle: 'Agent workbench',
      agent: CONTENT_DESIGNER,
      tests: TESTS.map((test) => ({
        name: test.name,
        input: test.input,
        checks: test.checks.map((check) =>
          check.value
            ? `${CHECK_LABELS[check.type]}: ${check.value}`
            : CHECK_LABELS[check.type]
        )
      }))
    })
  }
}
