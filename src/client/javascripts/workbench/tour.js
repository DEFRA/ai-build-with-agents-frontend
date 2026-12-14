import { ANSWERS, CONTENT_DESIGNER, JUDGE_MARKS, TESTS } from './data.js'
import { evidenceFor } from './evidence.js'
import { markCheck } from './checks.js'
import { StoppedError } from '../common/timing.js'

/**
 * The tour's content designer: its draft, published versions, tests, runs and
 * promotion requests, all kept in the browser.
 */

export const TEST_INTERVAL_MS = 600
export const LEVEL_ORDER = ['L0', 'L1', 'L2', 'L3', 'L4']
const PERSON = 'You'

function startingDefinition() {
  const agent = CONTENT_DESIGNER
  return {
    name: agent.name,
    profession: agent.profession,
    role: agent.role,
    instructions: agent.startingInstructions,
    answerShape: structuredClone(agent.answerShape),
    workKind: agent.workKind,
    qualityBar: agent.qualityBar,
    tools: [...agent.tools]
  }
}

export function createTour(clock) {
  const now = clock.now()
  const definition = startingDefinition()
  return {
    clock,
    draft: definition,
    hasChanges: false,
    changedAt: now,
    changedBy: 'squad',
    versions: [
      {
        number: 1,
        definition: structuredClone(definition),
        note: "The squad's starting version",
        by: 'squad',
        at: now
      }
    ],
    publishedVersion: 1,
    level: CONTENT_DESIGNER.level,
    tests: TESTS.map((test) => ({ ...structuredClone(test), active: true })),
    nextTestNumber: 1,
    testsChangedAt: 0,
    runs: [],
    promotion: null,
    pastPromotions: []
  }
}

export function nextLevel(tour) {
  const index = LEVEL_ORDER.indexOf(tour.level)
  return index < LEVEL_ORDER.length - 1 ? LEVEL_ORDER[index + 1] : null
}

export function publishedDefinition(tour) {
  return tour.versions.find(
    (version) => version.number === tour.publishedVersion
  ).definition
}

export function saveDraft(tour, definition) {
  tour.draft = { ...tour.draft, ...definition }
  tour.hasChanges = true
  tour.changedAt = tour.clock.now()
  tour.changedBy = PERSON
}

export function publish(tour, note) {
  if (note.trim().length < 3) {
    return {
      problem: 'Write a note of at least 3 characters about what changed.'
    }
  }
  if (!tour.hasChanges) {
    return { problem: 'Nothing has changed since the last published version.' }
  }
  const number = tour.publishedVersion + 1
  tour.versions.unshift({
    number,
    definition: structuredClone(tour.draft),
    note: note.trim(),
    by: PERSON,
    at: tour.clock.now()
  })
  tour.publishedVersion = number
  tour.hasChanges = false
  return { number }
}

function testsChanged(tour) {
  tour.testsChangedAt = tour.clock.now()
}

export function addTest(tour, test) {
  tour.tests.push({
    id: `added-${tour.nextTestNumber++}`,
    ...test,
    active: true
  })
  testsChanged(tour)
}

export function changeTest(tour, testId, change) {
  Object.assign(
    tour.tests.find((test) => test.id === testId),
    change
  )
  testsChanged(tour)
}

export function deleteTest(tour, testId) {
  tour.tests = tour.tests.filter((test) => test.id !== testId)
  testsChanged(tour)
}

/** The pre-set answer for a test, given the instructions being tested. */
export function answerFor(testId, instructions) {
  if (testId === 'missing-cph') {
    return ANSWERS[
      instructions.includes('Enter')
        ? 'missing-cph.with_enter'
        : 'missing-cph.without_enter'
    ]
  }
  return ANSWERS[testId] ?? ANSWERS.any_other_test
}

export function judgeMarkFor(testId) {
  return JUDGE_MARKS[testId] ?? JUDGE_MARKS.any_other_test
}

export function runOneTest(test, instructions) {
  const answer = answerFor(test.id, instructions)
  const answerText = JSON.stringify(answer)
  const checks = test.checks.map((check) =>
    markCheck(check, answerText, judgeMarkFor(test.id))
  )
  return {
    testId: test.id,
    name: test.name,
    ok: checks.length > 0 && checks.every((check) => check.ok),
    checks,
    answer
  }
}

/** What a run tests: the draft if it has changes, otherwise the published version. */
export function whatARunTests(tour) {
  return tour.hasChanges
    ? { version: 0, instructions: tour.draft.instructions }
    : {
        version: tour.publishedVersion,
        instructions: publishedDefinition(tour).instructions
      }
}

export async function runTests(tour, { sleep, onProgress = () => {}, signal }) {
  const tests = tour.tests.filter((test) => test.active)
  const tested = whatARunTests(tour)
  const run = {
    id: tour.runs.length + 1,
    ...tested,
    startedAt: tour.clock.now(),
    status: 'running',
    results: [],
    passed: 0,
    total: tests.length,
    error: null
  }
  tour.runs.push(run)
  try {
    for (const test of tests) {
      await sleep(TEST_INTERVAL_MS, signal)
      const result = runOneTest(test, tested.instructions)
      run.results.push(result)
      if (result.ok) run.passed++
      onProgress(run)
    }
    run.status = 'done'
  } catch (error) {
    if (!(error instanceof StoppedError)) throw error
    run.status = 'stopped'
    run.error = 'Stopped by a person'
  }
  run.finishedAt = tour.clock.now()
  onProgress(run)
  return run
}

export function askForPromotion(tour, reason) {
  const to = nextLevel(tour)
  const evidence = evidenceFor(tour, to, tour.clock.now())
  if (!evidence?.ok) {
    return { problem: evidence?.summary ?? 'L4 (unattended) is on hold.' }
  }
  if (reason.trim().length < 3) {
    return { problem: 'Give a reason of at least 3 characters.' }
  }
  tour.promotion = {
    from: tour.level,
    to,
    version: tour.publishedVersion,
    reason: reason.trim(),
    askedBy: PERSON,
    askedAt: tour.clock.now(),
    sponsor: null,
    sponsorAt: null,
    assurance: null,
    assuranceAt: null
  }
  return {}
}

/** In the tour one person can approve as both roles. */
export function approvePromotion(tour, role) {
  const request = tour.promotion
  request[role] = PERSON
  request[`${role}At`] = tour.clock.now()
  if (!request.sponsor || !request.assurance) return { complete: false }
  const evidence = evidenceFor(tour, request.to, tour.clock.now())
  tour.promotion = null
  if (!evidence.ok) {
    tour.pastPromotions.unshift({
      ...request,
      status: 'refused',
      note: evidence.summary
    })
    return { complete: true, promoted: false, problem: evidence.summary }
  }
  tour.level = request.to
  tour.pastPromotions.unshift({ ...request, status: 'done' })
  return { complete: true, promoted: true }
}

export function withdrawPromotion(tour) {
  tour.pastPromotions.unshift({ ...tour.promotion, status: 'withdrawn' })
  tour.promotion = null
}
