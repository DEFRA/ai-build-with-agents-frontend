import {
  AGENTS,
  PHASES,
  SCRIPTED_OUTPUTS,
  STEPS
} from '#/client/javascripts/mission/data.js'
import { summariseStep } from '#/client/javascripts/mission/summaries.js'

/**
 * The mission page. The interactive mission runs in the browser; without
 * JavaScript the page shows the whole scripted mission as a record.
 */

export function scriptedRecord() {
  return PHASES.map((phase) => ({
    name: phase.name,
    gate: phase.gate,
    steps: STEPS.filter((step) => step.phase === phase.id && !step.isMerge).map(
      (step) => ({
        title: step.title,
        agent: AGENTS.find((agent) => agent.id === step.agent).name,
        summary: summariseStep(step.id, SCRIPTED_OUTPUTS[step.id])
      })
    )
  }))
}

export const missionController = {
  handler(_request, h) {
    return h.view('mission/index', {
      pageTitle: 'Mission',
      record: scriptedRecord()
    })
  }
}
