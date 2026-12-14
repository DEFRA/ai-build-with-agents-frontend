/**
 * Spans in one trace, named the way OpenTelemetry's GenAI conventions name them.
 */

export class Tracer {
  constructor({ clock, randomHex }) {
    this.clock = clock
    this.randomHex = randomHex
    this.traceId = randomHex(32)
    this.spans = []
  }

  start(
    name,
    { parent = null, kind = 'internal', family = null, attributes = {} } = {}
  ) {
    const span = {
      id: this.randomHex(16),
      parent: parent?.id ?? null,
      name,
      kind,
      family,
      start: this.clock.elapsed(),
      end: null,
      status: 'running',
      attributes: { 'trace.id': this.traceId, ...attributes }
    }
    this.spans.push(span)
    return span
  }

  end(span, status = 'ok', attributes = {}) {
    if (!span || span.end !== null) {
      return
    }
    span.end = this.clock.elapsed()
    span.status = status
    Object.assign(span.attributes, attributes)
  }

  endAllOpen(status) {
    this.spans
      .filter((span) => span.end === null)
      .forEach((span) => this.end(span, status))
  }
}

export function spanDepth(span, spansById) {
  let depth = 0
  let parent = span.parent
  while (parent && spansById[parent] && depth < 8) {
    depth++
    parent = spansById[parent].parent
  }
  return depth
}

/** Spans in tree order: each parent followed by its children. */
export function spansInTreeOrder(spans) {
  const children = {}
  spans.forEach((span) => {
    ;(children[span.parent ?? 'root'] ??= []).push(span)
  })
  const ordered = []
  const walk = (parentId) =>
    (children[parentId] ?? []).forEach((child) => {
      ordered.push(child)
      walk(child.id)
    })
  walk('root')
  return ordered
}
