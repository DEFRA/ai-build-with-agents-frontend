import { parseAnswer, textValues, markCheck, checkLabel } from './checks.js'
import {
  shapeFromParts,
  partsFromShape,
  toPartName,
  itemFields
} from './answer-parts.js'

describe('#parseAnswer', () => {
  test('Should read JSON, JSON inside other text, or give up', () => {
    expect(parseAnswer('{"a":1}')).toEqual({ a: 1 })
    expect(parseAnswer('Here you go: {"a":2} thanks')).toEqual({ a: 2 })
    expect(parseAnswer('no json here')).toBeNull()
    expect(parseAnswer('broken {"a":}')).toBeNull()
  })
})

describe('#textValues', () => {
  test('Should collect every piece of text in an answer', () => {
    expect(
      textValues({ heading: 'A', list: ['B', { c: 'C' }], count: 3 })
    ).toEqual(['A', 'B', 'C'])
  })
})

describe('#markCheck', () => {
  const answer = {
    heading: 'Check if you can get hedgerow funding',
    body: 'You must utilise the form.'
  }

  test.each([
    [{ type: 'contains', value: 'hedgerow' }, true],
    [{ type: 'not_contains', value: 'HEDGEROW' }, false],
    [{ type: 'max_words', value: '5' }, false],
    [{ type: 'json_keys', value: 'heading, body' }, true],
    [{ type: 'json_keys', value: 'heading, missing' }, false],
    [{ type: 'plain_english' }, false]
  ])('%o passes: %s', (check, expected) => {
    expect(markCheck(check, JSON.stringify(answer)).ok).toBe(expected)
  })

  test('Should mark plain text, judge checks and unknown checks', () => {
    expect(
      markCheck({ type: 'contains', value: 'hedgerow' }, 'About hedgerows').ok
    ).toBe(true)
    expect(
      markCheck({ type: 'json_keys', value: 'heading' }, 'not json').detail
    ).toBe("The reply isn't a JSON object")
    expect(
      markCheck({ type: 'judge', value: 'Clear' }, '{}', {
        pass: true,
        reason: 'Clear'
      })
    ).toMatchObject({ ok: true, byJudge: true })
    expect(markCheck({ type: 'judge' }, '{}').detail).toBe('No reason given')
    expect(markCheck({ type: 'odd' }, '{}').ok).toBe(false)
  })

  test('Should name each kind of check', () => {
    expect(checkLabel('contains')).toBe('Must mention')
    expect(checkLabel('odd')).toBe('odd')
  })
})

describe('answer parts', () => {
  test('Should turn parts into an answer shape and back', () => {
    const parts = [
      { name: 'Heading', type: 'text' },
      { name: 'Error messages', type: 'items', fields: 'field, message' },
      { name: 'Tips', type: 'list' },
      { name: 'Eligible', type: 'yesno' },
      { name: '', type: 'text' }
    ]

    const { shape } = shapeFromParts(parts)

    expect(shape).toEqual({
      heading: '',
      error_messages: [{ field: '', message: '' }],
      tips: [''],
      eligible: false
    })
    expect(partsFromShape(shape).map((part) => part.type)).toEqual([
      'text',
      'items',
      'list',
      'yesno'
    ])
  })

  test('Should explain what is missing', () => {
    expect(shapeFromParts([]).problem).toBe(
      'The answer needs at least one part.'
    )
    expect(
      shapeFromParts([{ name: 'x', type: 'items', fields: '' }]).problem
    ).toContain('field, message')
    expect(toPartName('  Hello, World! ')).toBe('hello_world')
    expect(itemFields(' a, ,b ')).toEqual(['a', 'b'])
  })
})
