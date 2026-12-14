import { SERVICE_STANDARD_POINTS, STEPS } from '../data.js'
import { runRuleTests } from '../rules-engine.js'
import { ratingCounts } from '../summaries.js'
import { html } from '../../common/html.js'
import { bulletList } from './shared.js'

/**
 * What a person reads at each gate before deciding.
 */

const list = (value) => (Array.isArray(value) ? value : [])

const EVIDENCE = {
  framing: (data) => {
    const brief = data('brief')
    return html`<p class="govuk-body">
        <strong>Problem:</strong> ${brief.problem_statement ?? ''}
      </p>
      <p class="govuk-body govuk-!-margin-bottom-1">
        <strong>Outcomes it aims for</strong>
      </p>
      ${bulletList(list(brief.outcomes).slice(0, 4))}
      <p class="govuk-body">
        <strong>Out of scope:</strong>
        ${list(brief.out_of_scope).join('; ') || 'none stated'}
      </p>`
  },
  discovery: (data) => {
    const needs = data('needs')
    const policy = data('policy')
    const journey = data('journey')
    return html`<p class="govuk-body govuk-!-margin-bottom-1">
        <strong>Top user needs</strong>
        <span class="govuk-hint govuk-!-display-inline"
          >(assumed until tested with real users)</span
        >
      </p>
      ${bulletList(
        list(needs.user_needs)
          .slice(0, 3)
          .map((need) => `As a ${need.as_a}, I need ${need.i_need}`)
      )}
      <p class="govuk-body govuk-!-margin-bottom-1">
        <strong>Policy conditions</strong>
      </p>
      ${bulletList(list(policy.eligibility_conditions))}
      <p class="govuk-body">
        <strong>Questions for the policy official:</strong>
        ${list(policy.ambiguities).length}
      </p>
      <p class="govuk-body">
        <strong>Journey:</strong> ${list(journey.journey_steps)
          .map((stage) => stage.stage)
          .join(' → ')}
      </p>`
  },
  alpha: (data, session) => {
    const rules = data('rules')
    const design = data('design')
    const tests = runRuleTests(session.artefacts.rules?.data)
    const highThreats = list(data('threats').threats).filter((threat) =>
      /high/i.test(threat.severity)
    ).length
    return html`<p class="govuk-body">
        <strong>Service:</strong> ${design.service_name ?? ''},
        ${list(design.pages).length} question pages
      </p>
      <p class="govuk-body govuk-!-margin-bottom-1">
        <strong>Rules the code will run</strong>
      </p>
      ${bulletList(list(rules.rules).map((rule) => rule.description || rule.id))}
      <p class="govuk-body">
        <strong>Rule tests:</strong> ${tests.filter((test) => test.pass).length}
        of ${tests.length} pass · <strong>High threats:</strong> ${highThreats}
        ·
        <strong>Accessibility issues:</strong>
        ${list(data('a11y').issues).length}
      </p>
      <p class="govuk-body">
        <button
          type="button"
          class="govuk-button govuk-button--secondary app-button--small"
          data-action="peek"
          data-key="prototype"
        >
          Try the prototype first
        </button>
      </p>`
  },
  beta: (data, session) => {
    const check = data('check')
    const redTeam = data('redteam')
    return html`<p class="govuk-body">
        <strong>Independent checker:</strong>
        ${String(check.verdict ?? 'not run')}
      </p>
      ${bulletList(list(check.automated_checks).map((item) => `${item.check}: ${item.result}`))}
      <p class="govuk-body govuk-!-margin-bottom-1">
        <strong>Red-team findings that need action</strong>
      </p>
      ${bulletList(
        list(redTeam.findings)
          .filter((finding) => /medium|high/i.test(finding.severity))
          .map((finding) => `${finding.attack}: ${finding.result}`)
      )}
      <p class="govuk-body">
        <strong>Merge:</strong> ${session.merge?.how ?? 'not merged'}
      </p>`
  },
  assessment: (data, session) => {
    const points = list(data('assess').points)
    return html`<p class="govuk-body">
        <strong>Mock assessment:</strong> ${ratingCounts(data('assess'))}
      </p>
      <p class="govuk-body govuk-!-margin-bottom-1">
        <strong>Gaps to close</strong>
      </p>
      ${bulletList(points.filter((point) => point.gap).map((point) => `${point.n}. ${SERVICE_STANDARD_POINTS[(Number(point.n) || 1) - 1]}: ${point.gap}`))}
      <p class="govuk-body-s">
        <strong>Stop criteria set at the start:</strong>
        ${session.mission.stopCriteria}
      </p>`
  }
}

export function gateEvidence(phase, session) {
  const data = (stepId) => session.artefacts[stepId]?.data ?? {}
  const unfinished = STEPS.filter(
    (step) =>
      step.phase === phase.id && !step.isMerge && !session.artefacts[step.id]
  )
  return html`${EVIDENCE[phase.id](data, session)}
    ${
      unfinished.length
        ? html`<div class="govuk-warning-text">
            <span class="govuk-warning-text__icon" aria-hidden="true">!</span
            ><strong class="govuk-warning-text__text"
              ><span class="govuk-visually-hidden">Warning</span>Not finished:
              ${unfinished.map((step) => step.title).join(', ')}. Iterate to try
              again.</strong
            >
          </div>`
        : ''
    }
    <p class="govuk-body-s">
      <strong>If you approve:</strong> ${phase.nextIfApproved}
    </p>
    <p class="govuk-body">
      <button
        type="button"
        class="govuk-button govuk-button--secondary app-button--small"
        data-action="peek"
        data-key="artefacts"
      >
        Read the full artefacts first
      </button>
    </p>`
}
