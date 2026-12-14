/**
 * Runs eligibility rules in code. The prototype's answer never comes from a
 * model: language is the model's job, rules are code's job.
 */

function isNumber(value) {
  return (
    value !== '' &&
    value !== null &&
    value !== undefined &&
    !Number.isNaN(Number(value))
  )
}

export function compareAnswer(operator, answer, ruleValue) {
  // A missing answer fails every rule: the rules fail closed
  if (answer === undefined || answer === null || answer === '') {
    return false
  }
  if (operator === 'in' || operator === 'notIn') {
    const allowed = Array.isArray(ruleValue)
      ? ruleValue.map(String)
      : String(ruleValue)
          .split(',')
          .map((item) => item.trim())
    const found = allowed.includes(String(answer))
    return operator === 'in' ? found : !found
  }
  const numeric = isNumber(answer) && isNumber(ruleValue)
  const left = numeric ? Number(answer) : String(answer).toLowerCase()
  const right = numeric ? Number(ruleValue) : String(ruleValue).toLowerCase()
  switch (operator) {
    case 'equals':
      return left === right
    case 'notEquals':
      return left !== right
    case 'gte':
      return left >= right
    case 'lte':
      return left <= right
    case 'gt':
      return left > right
    case 'lt':
      return left < right
    default:
      return false
  }
}

export function evaluateRules(rules, answers) {
  const passes = []
  const fails = []
  for (const rule of rules ?? []) {
    ;(compareAnswer(rule.operator, answers[rule.field], rule.value)
      ? passes
      : fails
    ).push(rule)
  }
  return { eligible: fails.length === 0, passes, fails }
}

export function runRuleTests(rulesOutput) {
  if (!rulesOutput) {
    return []
  }
  return (rulesOutput.tests ?? []).map((test) => {
    const result = evaluateRules(rulesOutput.rules, test.answers ?? {}).eligible
      ? 'eligible'
      : 'not_eligible'
    return {
      name: test.name,
      expected: test.expected,
      result,
      pass: result === test.expected
    }
  })
}
