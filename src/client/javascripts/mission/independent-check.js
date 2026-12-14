import { runRuleTests } from './rules-engine.js'

/**
 * Adds the automated checks the independent checker runs before it can pass
 * a pull request.
 */
export function addAutomatedChecks(checkerOutput, { rules, content }) {
  const ruleTests = runRuleTests(rules)
  const fieldIds = new Set((rules?.fields ?? []).map((field) => field.id))
  const rulesWithoutField = (rules?.rules ?? [])
    .filter((rule) => !fieldIds.has(rule.field))
    .map((rule) => rule.id)
  const fieldsWithMessage = new Set(
    (content?.error_messages ?? []).map((message) => message.field)
  )
  const fieldsWithoutMessage = [...fieldIds].filter(
    (id) => !fieldsWithMessage.has(id)
  )

  const automatedChecks = [
    {
      check: `Policy family's rule tests (${ruleTests.length})`,
      result:
        ruleTests.length && ruleTests.every((test) => test.pass)
          ? 'pass'
          : 'fail',
      detail:
        ruleTests
          .filter((test) => !test.pass)
          .map((test) => test.name)
          .join(', ') || 'all pass'
    },
    {
      check: 'Every rule checks a field the prototype asks',
      result: rulesWithoutField.length ? 'fail' : 'pass',
      detail: rulesWithoutField.length
        ? 'Missing fields for ' + rulesWithoutField.join(', ')
        : 'all rules covered'
    },
    {
      check: 'Every field has an error message',
      result: fieldsWithoutMessage.length ? 'fail' : 'pass',
      detail: fieldsWithoutMessage.length
        ? 'No message for ' + fieldsWithoutMessage.join(', ')
        : 'all fields covered'
    }
  ]
  const allPass = automatedChecks.every((check) => check.result === 'pass')
  return {
    output: {
      ...checkerOutput,
      automated_checks: automatedChecks,
      verdict:
        String(checkerOutput.verdict).toLowerCase() === 'pass' && allPass
          ? 'pass'
          : 'fail'
    },
    ruleTests
  }
}
