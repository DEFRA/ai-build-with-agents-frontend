/**
 * The parts an agent's answer must contain, edited as a list instead of JSON.
 */

export const PART_SHAPES = {
  text: () => '',
  list: () => [''],
  yesno: () => false,
  items: (fields) => [Object.fromEntries(fields.map((field) => [field, '']))]
}

export function toPartName(text) {
  return String(text)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40)
}

export function itemFields(text) {
  return String(text ?? '')
    .split(',')
    .map(toPartName)
    .filter(Boolean)
}

export function partsFromShape(shape) {
  return Object.entries(shape ?? {}).map(([name, value]) => {
    if (typeof value === 'boolean') return { name, type: 'yesno' }
    if (Array.isArray(value) && value[0] && typeof value[0] === 'object') {
      return { name, type: 'items', fields: Object.keys(value[0]).join(', ') }
    }
    if (Array.isArray(value)) return { name, type: 'list' }
    return { name, type: 'text' }
  })
}

/** Builds the answer shape, or returns the problem with the parts. */
export function shapeFromParts(parts) {
  const shape = {}
  for (const part of parts) {
    const name = toPartName(part.name)
    if (!name) continue
    if (part.type === 'items' && !itemFields(part.fields).length) {
      return {
        problem: 'Say what each item has, for example "field, message".'
      }
    }
    shape[name] = PART_SHAPES[part.type](itemFields(part.fields))
  }
  if (!Object.keys(shape).length) {
    return { problem: 'The answer needs at least one part.' }
  }
  return { shape }
}
