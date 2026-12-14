/**
 * One-line summaries of each step's output, used on cards and in narration.
 */

const count = (value) => (Array.isArray(value) ? value.length : 0)
const list = (value) => (Array.isArray(value) ? value : [])

const SUMMARIES = {
  brief: (d) => `${count(d.users)} user groups, ${count(d.outcomes)} outcomes`,
  needs: (d) =>
    `${count(d.user_needs)} user needs, ${count(d.evidence_gaps)} evidence gaps`,
  policy: (d) =>
    `${count(d.eligibility_conditions)} conditions, ${count(d.ambiguities)} questions for policy`,
  journey: (d) =>
    `${count(d.journey_steps)}-stage journey, with phone and agent routes`,
  rules: (d) =>
    `${count(d.fields)} questions, ${count(d.rules)} rules, ${count(d.tests)} tests`,
  design: (d) => `"${d.service_name || 'Service'}", ${count(d.pages)} pages`,
  content: (d) =>
    `${count(d.edits)} rewrites, ${count(d.error_messages)} error messages` +
    (d.reading_age ? `, reading age ${d.reading_age}` : ''),
  arch: (d) => `${count(d.adrs)} decisions, ${count(d.components)} components`,
  threats: (d) => {
    const high = list(d.threats).filter((threat) =>
      /high/i.test(threat.severity)
    ).length
    return `${count(d.threats)} threats (${high} high), ${count(d.requirements)} requirements`
  },
  a11y: (d) => `${count(d.issues)} accessibility issues to fix`,
  build: (d) => `Pull request: ${d.pr_title || 'beta build'}`,
  check: (d) => {
    const checks = list(d.automated_checks)
    const passed = checks.filter((check) => check.result === 'pass').length
    const verdict =
      String(d.verdict).toLowerCase() === 'pass' ? 'Passed' : 'Failed'
    return `${verdict}: ${passed} of ${checks.length} automated checks`
  },
  redteam: (d) => {
    const needAction = list(d.findings).filter((finding) =>
      /medium|high/i.test(finding.severity)
    )
    return `${count(d.findings)} attacks tried, ${needAction.length} need action`
  },
  assess: (d) => ratingCounts(d),
  sustain: (d) => `${count(d.risks)} risks, ${count(d.actions)} actions`,
  retro: (d) => `${count(d.next)} next steps`
}

export function ratingCounts(assessment) {
  const points = list(assessment?.points)
  const howMany = (rating) =>
    points.filter((point) => point.rating === rating).length
  return `${howMany('green')} green, ${howMany('amber')} amber, ${howMany('red')} red`
}

export function summariseStep(stepId, output) {
  const summarise = SUMMARIES[stepId]
  return summarise ? summarise(output ?? {}) : 'Done'
}
