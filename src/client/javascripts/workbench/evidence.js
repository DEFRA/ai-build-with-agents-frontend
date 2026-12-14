import { EVIDENCE_RULES } from './data.js'

/**
 * Whether the published version has the test evidence a level needs.
 */

const DAY_MS = 24 * 60 * 60 * 1000

export function activeTestCount(tour) {
  return tour.tests.filter((test) => test.active).length
}

export function latestRunOn(tour, version) {
  return (
    tour.runs
      .filter((run) => run.status === 'done' && run.version === version)
      .at(-1) ?? null
  )
}

export function isFresh(tour, run) {
  return run.startedAt >= tour.testsChangedAt
}

export function evidenceFor(tour, levelId, now) {
  const rule = EVIDENCE_RULES[levelId]
  if (!rule) return null
  const version = tour.publishedVersion
  if (version < 2) {
    return {
      ok: false,
      rule,
      missing: 'publish',
      summary:
        "Publish version 2 first. Missions use the squad's built-in prompt until then, so tests of version 1 wouldn't show how the agent really behaves."
    }
  }
  const percent = Math.round(rule.minPassRate * 100)
  const needs = `at least ${rule.minTests} tests passing ${percent}% or more, run on the published version (v${version}) in the last ${rule.maxAgeDays} days`
  const best = tour.runs
    .filter(
      (run) =>
        run.status === 'done' &&
        run.version === version &&
        run.total >= rule.minTests &&
        isFresh(tour, run)
    )
    .at(-1)
  if (!best) {
    const testCount = activeTestCount(tour)
    if (testCount < rule.minTests) {
      return {
        ok: false,
        rule,
        missing: 'tests',
        summary: `${levelId} needs at least ${rule.minTests} tests, and this agent has ${testCount}. Add ${rule.minTests - testCount} more, then run them on version ${version}.`
      }
    }
    return {
      ok: false,
      rule,
      missing: 'run',
      summary: `${levelId} needs ${needs}. Run the current tests on version ${version}.`
    }
  }
  const rate = best.passed / best.total
  const ageDays = Math.floor((now - best.startedAt) / DAY_MS)
  const ok = rate >= rule.minPassRate && ageDays <= rule.maxAgeDays
  const latest = `latest: ${best.passed} of ${best.total} (${Math.round(rate * 100)}%) on v${best.version}, ${ageDays} days ago`
  return {
    ok,
    rule,
    missing: ok ? null : 'score',
    summary: ok
      ? `Meets the ${levelId} bar: ${latest}.`
      : `${levelId} needs ${needs}; ${latest}.`
  }
}

export function rulesText() {
  return (
    'What each level needs: ' +
    Object.entries(EVIDENCE_RULES)
      .map(
        ([level, rule]) =>
          `${level}, at least ${rule.minTests} tests with ${Math.round(rule.minPassRate * 100)}% passing, run in the last ${rule.maxAgeDays} days`
      )
      .join('; ') +
    '. L4 is on hold.'
  )
}
