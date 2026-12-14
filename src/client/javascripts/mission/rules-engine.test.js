import { compareAnswer, evaluateRules, runRuleTests } from './rules-engine.js'
import { SCRIPTED_OUTPUTS } from './data.js'

describe('#compareAnswer', () => {
  test.each([
    ['in', 'yes', ['yes', 'not_sure'], true],
    ['in', 'no', 'yes, not_sure', false],
    ['notIn', 'no', ['yes'], true],
    ['equals', 'Yes', 'yes', true],
    ['notEquals', 'no', 'yes', true],
    ['gte', '20', 20, true],
    ['lte', '19', 20, true],
    ['gt', 21, '20', true],
    ['lt', '', 20, false],
    ['unknown', 'a', 'a', false]
  ])('%s with %s and %s gives %s', (operator, answer, value, expected) => {
    expect(compareAnswer(operator, answer, value)).toBe(expected)
  })
})

describe('#evaluateRules', () => {
  test('Should split rules into passes and fails', () => {
    const rules = [
      { id: 'R1', field: 'metres', operator: 'gte', value: 20 },
      { id: 'R2', field: 'england', operator: 'equals', value: 'yes' }
    ]

    const result = evaluateRules(rules, { metres: 10, england: 'yes' })

    expect(result.eligible).toBe(false)
    expect(result.fails.map((rule) => rule.id)).toEqual(['R1'])
    expect(evaluateRules(undefined, {}).eligible).toBe(true)
  })
})

describe('#runRuleTests', () => {
  test('Should run the scripted rule tests, which all pass', () => {
    const results = runRuleTests(SCRIPTED_OUTPUTS.rules)

    expect(results).toHaveLength(4)
    expect(results.every((result) => result.pass)).toBe(true)
    expect(runRuleTests(null)).toEqual([])
    expect(runRuleTests({ rules: [] })).toEqual([])
  })
})
