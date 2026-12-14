import { EVIDENCE_RULES } from './data.js'
import {
  activeTestCount,
  evidenceFor,
  isFresh,
  latestRunOn
} from './evidence.js'
import { nextLevel } from './tour.js'
import { plural } from '../common/format.js'

/**
 * What the person should do next, and which of the four steps that is:
 * 0 Write it, 1 Test it, 2 Publish it, 3 Promote it.
 */

const STEP = { write: 0, test: 1, publish: 2, promote: 3 }

/** The change the tour suggests: it fixes the one test that version 1 fails. */
export const SUGGESTED_SENTENCE =
  'Start error messages for empty fields with “Enter”, as the GOV.UK Design System does.'

function lastDraftRunSinceChange(tour) {
  return (
    tour.runs
      .filter(
        (run) =>
          run.status === 'done' &&
          run.version === 0 &&
          run.startedAt >= tour.changedAt &&
          isFresh(tour, run)
      )
      .at(-1) ?? null
  )
}

export function nextStep(tour, now) {
  const testCount = activeTestCount(tour)
  const level = nextLevel(tour)
  const bar = EVIDENCE_RULES[level]?.minPassRate ?? 0.9

  if (tour.publishedVersion === 1 && !tour.hasChanges) {
    return {
      current: STEP.write,
      done: [],
      text: `Version 1 is the squad’s built-in prompt. To improve this agent, edit its instructions below and publish version 2. For example, add: “${SUGGESTED_SENTENCE}”`,
      action: 'write',
      label: 'Edit the instructions'
    }
  }
  if (!testCount) {
    return {
      current: STEP.test,
      done: [STEP.write],
      text: 'Write at least one test: a question it must answer well, and what a good answer looks like.',
      action: 'add-test',
      label: 'Add a test'
    }
  }
  if (tour.hasChanges) {
    const draftRun = lastDraftRunSinceChange(tour)
    if (!draftRun) {
      return {
        current: STEP.test,
        done: [STEP.write],
        text: `Try your changes: run the ${plural(testCount, 'test')} on this draft. Draft runs are for trying things out and don’t count towards promotion.`,
        action: 'run',
        label: 'Run the tests'
      }
    }
    const version = tour.publishedVersion + 1
    const lead =
      draftRun.passed / draftRun.total >= bar
        ? 'When you’re happy, publish'
        : 'You can improve it first, or publish'
    return {
      current: STEP.publish,
      done: [STEP.write, STEP.test],
      text: `The draft passed ${draftRun.passed} of ${draftRun.total}. ${lead} it as version ${version}. The tests then run again on the published version, which is what counts towards promotion.`,
      action: 'publish',
      label: 'Publish and run again'
    }
  }
  if (tour.promotion) {
    const { to, sponsor, assurance } = tour.promotion
    return {
      current: STEP.promote,
      done: [STEP.write, STEP.test, STEP.publish],
      text: `Waiting for approval to move to ${to}. Sponsor: ${sponsor ? `approved by ${sponsor}` : 'not yet'}. Assurance lead: ${assurance ? `approved by ${assurance}` : 'not yet'}.`,
      action: 'promote',
      label: 'See the request'
    }
  }
  if (tour.level === 'L3') {
    return {
      current: null,
      done: [STEP.write, STEP.test, STEP.publish, STEP.promote],
      text: 'This agent is at L3. L4 (unattended) is on hold.'
    }
  }
  const evidence = evidenceFor(tour, level, now)
  const version = tour.publishedVersion
  if (evidence.ok) {
    return {
      current: STEP.promote,
      done: [STEP.write, STEP.test, STEP.publish],
      text: `Version ${version} meets the bar for ${level}. Ask for promotion: the sponsor and the assurance lead then approve it.`,
      action: 'promote',
      label: 'Ask for promotion'
    }
  }
  const published = { current: STEP.test, done: [STEP.write, STEP.publish] }
  if (evidence.missing === 'tests') {
    return {
      ...published,
      text: evidence.summary,
      action: 'add-test',
      label: 'Add a test'
    }
  }
  const run = latestRunOn(tour, version)
  if (run && !isFresh(tour, run)) {
    return {
      ...published,
      text: `Your tests have changed since version ${version} was last run. Run them again to see where it stands.`,
      action: 'run',
      label: 'Run the tests'
    }
  }
  if (!run || evidence.missing === 'run') {
    return {
      ...published,
      text: `Run the tests on version ${version}. ${evidence.summary}`,
      action: 'run',
      label: 'Run the tests'
    }
  }
  return {
    ...published,
    text: `Version ${version} passed ${run.passed} of ${run.total}. ${level} needs ${Math.round(bar * 100)}% across at least ${evidence.rule.minTests} tests. Improve the instructions or add tests, then publish again.`,
    action: 'write',
    label: 'Edit the instructions'
  }
}
