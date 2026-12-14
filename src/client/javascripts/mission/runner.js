import {
  AGENTS,
  FAMILIES,
  HOLDING_NUMBER_PATTERN,
  PHASES,
  SCRIPTED_OUTPUTS,
  SENSITIVE_LOCATION_PATTERN,
  STEPS
} from './data.js'
import { ORCHESTRATOR, PLATFORM_GATEWAY, agentActor } from './actors.js'
import {
  costOfCall,
  estimateTokens,
  newlyCrossedThresholds
} from './metering.js'
import { addAutomatedChecks } from './independent-check.js'
import { buildPrompt } from './prompt.js'
import { summariseStep } from './summaries.js'
import { levelById, levelIndex } from './levels.js'
import { gateEvidence } from './views/gate-evidence.js'
import {
  WATCH_PERIOD_MS,
  agentById,
  levelOf,
  narrate,
  notify,
  person,
  record,
  resetMission,
  speedOf,
  stepById
} from './session.js'
import { StoppedError } from '../common/timing.js'
import {
  clipText,
  formatMoney,
  formatSeconds,
  lowerFirst
} from '../common/format.js'
import { html } from '../common/html.js'

/**
 * Runs the scripted mission: phases, steps, gates and the merge, under the
 * simulated platform gateway.
 */

const STREAM_SLICES = 14
const ESTIMATED_OUTPUT_TOKENS = 700
const FAST_DECISION_MS = 1500
const PROTOTYPE_STEPS = ['rules', 'design', 'content']

export function stopDateFrom(today) {
  const date = new Date(today)
  date.setDate(date.getDate() + 84)
  return date
}

/** The reason a mission must be refused before it starts, if any. */
export function redLineRefusal(mission) {
  const text = mission.problem + mission.evidence
  if (
    mission.classification === 'sensitive' ||
    HOLDING_NUMBER_PATTERN.test(text) ||
    SENSITIVE_LOCATION_PATTERN.test(text)
  ) {
    return {
      rule: 'red-line-6',
      summary:
        'Mission refused at the gateway: red line 6, sensitive locations never leave the lab',
      message:
        'Red line 6: missions with sensitive locations or holding numbers are refused.'
    }
  }
  if (!mission.stopCriteria || !mission.stopDate) {
    return {
      rule: 'red-line-5',
      summary:
        'Mission refused: red line 5 needs a stop date, a sponsor and a kill switch',
      message: 'Red line 5: every trial needs a stop date and stop criteria.'
    }
  }
  return null
}

export function newMission(session, form) {
  const today = session.clock.today()
  const stamp = today.toISOString().slice(0, 10).replace(/-/g, '')
  return {
    id: `msn_${stamp}_${session.randomHex(4)}`,
    title: form.title.trim() || 'Untitled mission',
    problem: form.problem.trim(),
    users: form.users.trim(),
    policy: form.policy.trim(),
    classification: form.classification,
    evidence: form.evidence.trim(),
    budget: Number(form.budget),
    stopCriteria: form.stopCriteria.trim(),
    stopDate: form.stopDate.trim(),
    sponsor: session.role
  }
}

export async function startMission(session, form) {
  if (session.killSwitches.global) {
    session.ui.toast(
      'Everything is stopped. Restart it in Controls first.',
      'error'
    )
    return
  }
  session.killSwitches.reset()
  const mission = newMission(session, form)
  resetMission(session, mission)
  const refusal = redLineRefusal(mission)
  if (refusal) {
    record(session, {
      type: 'mission.refused',
      actor: PLATFORM_GATEWAY,
      summary: refusal.summary,
      data: { rule: refusal.rule }
    })
    session.status = 'refused'
    notify(session, 'err', refusal.message)
    return
  }
  session.ui.navigate('mission')
  try {
    await runMission(session)
  } catch (error) {
    notify(session, 'err', 'The mission stopped unexpectedly: ' + error.message)
    await finishMission(session, 'stopped')
  }
}

export async function runMission(session) {
  const { mission } = session
  session.status = 'running'
  session.watchUntil = session.clock.now() + WATCH_PERIOD_MS
  session.rootSpan = session.tracer.start(`mission ${mission.title}`, {
    kind: 'mission',
    family: 'mission',
    attributes: {
      'squad.mission_id': mission.id,
      'defra.data_classification': mission.classification,
      'defra.sponsor': session.role
    }
  })
  record(session, {
    type: 'mission.start',
    actor: person(session),
    summary: `Mission started: ${mission.title}`,
    data: { mission },
    span: session.rootSpan
  })

  for (const [index, phase] of PHASES.entries()) {
    let decision
    do {
      await runPhase(session, phase)
      if (isStopped(session)) return finishMission(session, 'stopped')
      decision = await openGate(session, phase)
      if (isStopped(session)) return finishMission(session, 'stopped')
      if (decision.choice === 'stop') {
        return finishMission(
          session,
          index === PHASES.length - 1 ? 'binned' : 'stopped'
        )
      }
      if (decision.choice === 'iterate') {
        session.feedback[phase.id] = decision.reason
        if (phase.id === 'beta') session.merge = null
      }
    } while (decision.choice === 'iterate')
  }
  return finishMission(session, 'complete')
}

function isStopped(session) {
  return session.killSwitches.mission || session.killSwitches.global
}

export async function runPhase(session, phase) {
  session.phase = phase.id
  const span = session.tracer.start(`phase ${phase.name}`, {
    parent: session.rootSpan,
    kind: 'phase',
    attributes: { 'squad.phase': phase.id }
  })
  session.phaseSpans[phase.id] = span
  record(session, {
    type: 'phase.start',
    actor: ORCHESTRATOR,
    summary: `${phase.name} started`,
    span
  })

  const steps = STEPS.filter((step) => step.phase === phase.id)
  for (const step of steps) {
    session.stepStatus[step.id] = 'queued'
    if (session.agentStatus[step.agent] !== 'thinking') {
      session.agentStatus[step.agent] = 'queued'
    }
  }
  session.gateStatus[phase.id] = { state: 'pending' }
  narrate(
    session,
    `${phase.name} starts. ${steps.filter((step) => !step.isMerge).length} agents have work to do.`
  )
  const oneAtATime = session.pace === 'presenter'
  if (oneAtATime) await session.sleep(1200)

  const done = new Set()
  const unfinished = new Set()
  let pending = steps.slice()
  const inPhase = (id) => steps.some((step) => step.id === id)
  while (pending.length && !isStopped(session)) {
    const blocked = pending.filter((step) =>
      step.dependsOn.some((id) => unfinished.has(id))
    )
    for (const step of blocked) skipStep(session, step, unfinished)
    pending = pending.filter((step) => !blocked.includes(step))
    let ready = pending.filter((step) =>
      step.dependsOn.every((id) => !inPhase(id) || done.has(id))
    )
    if (!ready.length) break
    if (session.pace === 'presenter') ready = ready.slice(0, 1)
    const results = await Promise.all(
      ready.map((step) => runStep(session, step))
    )
    ready.forEach((step, index) =>
      (results[index] ? done : unfinished).add(step.id)
    )
    pending = pending.filter((step) => !ready.includes(step))
    if (session.pace === 'presenter') await session.sleep(1300)
  }

  const records = session.log.records.filter(
    (entry) => entry.phase === phase.id
  )
  const refusals = records.filter(
    (entry) =>
      entry.type === 'gateway.decision' && entry.data.decision === 'deny'
  ).length
  const injections = records.filter(
    (entry) => entry.type === 'injection.detected'
  ).length
  record(session, {
    type: 'oversight.note',
    actor: agentActor(agentById('log-reader')),
    summary: `Log reader: ${records.length} records in ${phase.name}; ${refusals} gateway refusals; ${injections} injection flags; ${unfinished.size} steps not finished.`,
    data: {
      records: records.length,
      denials: refusals,
      injection: injections,
      unfinished: [...unfinished]
    }
  })
  session.tracer.end(span, unfinished.size ? 'partial' : 'ok')
  record(session, {
    type: 'phase.end',
    actor: ORCHESTRATOR,
    summary: `${phase.name} finished`,
    data: { done: [...done], unfinished: [...unfinished] },
    span
  })
}

function skipStep(session, step, unfinished) {
  unfinished.add(step.id)
  session.stepStatus[step.id] = 'skipped'
  session.agentStatus[step.agent] = 'blocked'
  record(session, {
    type: 'step.skipped',
    actor: ORCHESTRATOR,
    summary: `${step.title} skipped: something it depends on did not finish`,
    data: { step: step.id }
  })
}

function inputsPhrase(session, step) {
  const inputs = step.inputs
    .filter((id) => session.artefacts[id])
    .map(
      (id) =>
        'the ' + (stepById(id).shortName ?? lowerFirst(stepById(id).title))
    )
  if (!inputs.length) return ''
  return inputs.length <= 2
    ? inputs.join(' and ')
    : `${inputs.slice(0, 2).join(', ')} and ${inputs.length - 2} more`
}

function setStatus(session, step, agent, status) {
  session.stepStatus[step.id] = status
  session.agentStatus[agent.id] = status === 'working' ? 'thinking' : status
  session.ui.changed()
}

export async function runStep(session, step) {
  const agent = agentById(step.agent)
  if (step.isMerge) return runMergeStep(session, step, agent)

  const running = {
    agent,
    controller: new AbortController(),
    killedAt: null,
    estimate: 0
  }
  session.running.set(step.id, running)
  const span = session.tracer.start(`invoke_agent ${agent.name}`, {
    parent: session.phaseSpans[step.phase],
    kind: 'agent',
    family: agent.family,
    attributes: {
      'gen_ai.operation.name': 'invoke_agent',
      'gen_ai.agent.id': agent.registerId,
      'gen_ai.agent.name': agent.name,
      'gen_ai.agent.version': agent.version,
      'defra.sponsor': FAMILIES.find((family) => family.id === agent.family)
        .sponsor,
      'defra.family': agent.family,
      'defra.autonomy': levelOf(session, agent),
      'squad.step': step.id
    }
  })
  record(session, {
    type: 'step.start',
    actor: agentActor(agent),
    summary: `${agent.name} started: ${step.title}`,
    data: { step: step.id },
    span
  })
  setStatus(session, step, agent, 'working')
  session.liveText[agent.id] = ''
  session.lastStepByAgent[agent.id] = step.id
  const inputs = inputsPhrase(session, step)
  narrate(
    session,
    `The ${lowerFirst(agent.name)} ${inputs ? `picks up ${inputs} and starts` : 'starts'} ${step.activity}.`
  )

  try {
    await waitWhilePaused(session, running.controller.signal)
    const prompt = buildPrompt(step, session.mission, session)
    const estimate = costOfCall(
      agent.model,
      estimateTokens(prompt),
      ESTIMATED_OUTPUT_TOKENS
    ).pounds
    const decision = await session.gateway.check(
      agent,
      {
        kind: 'model',
        estimate,
        text: step.readsEvidence ? session.mission.evidence : ''
      },
      span
    )
    if (!decision.allow) return blockStep(session, step, agent, span, decision)
    if (step.tool) {
      await useTool(session, step, agent, span, running.controller.signal)
    }

    session.reserved += estimate
    running.estimate = estimate
    let output = await produceScriptedOutput(
      session,
      step,
      agent,
      prompt,
      span,
      running.controller.signal
    )
    if (step.id === 'check') output = runIndependentCheck(session, output)
    await commitArtefact(session, step, agent, output, prompt, span)

    setStatus(session, step, agent, 'done')
    session.tracer.end(span, 'ok')
    record(session, {
      type: 'step.end',
      actor: agentActor(agent),
      summary: `${agent.name} finished: ${step.title}`,
      data: { step: step.id },
      span
    })
    narrate(
      session,
      `The ${lowerFirst(agent.name)} finished ${lowerFirst(step.title)}: ${summariseStep(step.id, session.artefacts[step.id]?.data)}.`
    )
    return true
  } catch (error) {
    if (error instanceof StoppedError) {
      return stoppedStep(session, step, agent, span, running)
    }
    setStatus(session, step, agent, 'failed')
    session.tracer.end(span, 'error', { 'error.type': error.message })
    record(session, {
      type: 'step.failed',
      actor: agentActor(agent),
      summary: `${agent.name} failed: ${error.message}`,
      data: { step: step.id },
      span
    })
    notify(session, 'err', `${agent.name} failed: ${error.message}`)
    narrate(
      session,
      `The ${lowerFirst(agent.name)} failed: ${error.message}.`,
      'stop'
    )
    return false
  } finally {
    session.reserved = Math.max(0, session.reserved - running.estimate)
    session.running.delete(step.id)
  }
}

async function waitWhilePaused(session, signal) {
  while (session.paused) await session.sleep(200, signal)
}

function blockStep(session, step, agent, span, decision) {
  const status = decision.rule === 'kill-switch' ? 'stopped' : 'blocked'
  setStatus(session, step, agent, status)
  session.tracer.end(span, 'denied')
  record(session, {
    type: 'step.blocked',
    actor: agentActor(agent),
    summary: `${agent.name} blocked: ${decision.reason}`,
    data: { step: step.id, rule: decision.rule },
    span
  })
  narrate(
    session,
    `The gateway stopped the ${lowerFirst(agent.name)}: ${decision.reason}.`,
    'stop'
  )
  return false
}

function stoppedStep(session, step, agent, span, running) {
  const milliseconds =
    running.killedAt === null
      ? null
      : Math.round(session.clock.now() - running.killedAt)
  setStatus(session, step, agent, 'stopped')
  session.tracer.end(span, 'stopped')
  const after =
    milliseconds === null ? '' : ` ${milliseconds} ms after the kill switch`
  record(session, {
    type: 'step.stopped',
    actor: agentActor(agent),
    summary: `${agent.name} stopped${after}`,
    data: { step: step.id, ms_to_stop: milliseconds },
    span
  })
  const pressed =
    milliseconds === null ? '' : ` ${milliseconds} ms after it was pressed`
  narrate(
    session,
    `The ${lowerFirst(agent.name)} was stopped by the kill switch${pressed}. Its next call will be refused.`,
    'stop'
  )
  if (milliseconds !== null) {
    session.ui.toast(
      `${agent.name} stopped ${milliseconds} ms after the kill switch`,
      'error'
    )
  }
  return false
}

async function useTool(session, step, agent, span, signal) {
  const decision = await session.gateway.check(
    agent,
    { kind: 'tool', tool: step.tool, action: 'run' },
    span
  )
  if (!decision.allow) return
  const toolSpan = session.tracer.start(`execute_tool ${step.tool}`, {
    parent: span,
    kind: 'tool',
    family: agent.family,
    attributes: {
      'gen_ai.operation.name': 'execute_tool',
      'gen_ai.tool.name': step.tool
    }
  })
  await session.sleep(120 / speedOf(session), signal)
  session.tracer.end(toolSpan)
  record(session, {
    type: 'tool.call',
    actor: agentActor(agent),
    summary: `${agent.name} ran ${step.tool}`,
    data: { tool: step.tool },
    span: toolSpan
  })
}

async function produceScriptedOutput(
  session,
  step,
  agent,
  prompt,
  parentSpan,
  signal
) {
  const span = session.tracer.start(`chat ${agent.model}`, {
    parent: parentSpan,
    kind: 'model',
    family: agent.family,
    attributes: {
      'gen_ai.operation.name': 'chat',
      'gen_ai.request.model': agent.model,
      'defra.model.family': agent.modelRole
    }
  })
  const text = JSON.stringify(SCRIPTED_OUTPUTS[step.id], null, 2)
  const sliceDelay = Math.max(
    60,
    (1600 + session.random() * 1400) / speedOf(session) / STREAM_SLICES
  )
  try {
    for (let slice = 1; slice <= STREAM_SLICES; slice++) {
      await session.sleep(sliceDelay, signal)
      session.liveText[agent.id] = text.slice(
        0,
        Math.round((text.length * slice) / STREAM_SLICES)
      )
      session.ui.changed()
    }
  } catch (error) {
    session.tracer.end(span, 'stopped')
    throw error
  }
  const inputTokens = estimateTokens(prompt)
  const outputTokens = estimateTokens(text)
  const cost = meterCall(session, agent, agent.model, inputTokens, outputTokens)
  session.tracer.end(span, 'ok', {
    'gen_ai.usage.input_tokens': inputTokens,
    'gen_ai.usage.output_tokens': outputTokens,
    'defra.cost.gbp': Number(cost.pounds.toFixed(5)),
    'defra.cost.carbon_g': Number(cost.carbonGrams.toFixed(3)),
    'defra.cost.water_ml': Number(cost.waterMl.toFixed(2))
  })
  record(session, {
    type: 'model.call',
    actor: agentActor(agent),
    summary: `${agent.name} called model "${agent.model}" · ${inputTokens + outputTokens} tokens · ${formatMoney(cost.pounds)}`,
    data: {
      model: agent.model,
      family: agent.modelRole,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      gbp: Number(cost.pounds.toFixed(5)),
      carbon_g: Number(cost.carbonGrams.toFixed(3)),
      water_ml: Number(cost.waterMl.toFixed(2)),
      estimated: true,
      prompt: clipText(prompt, 4000),
      output: clipText(text, 4000)
    },
    span
  })
  return structuredClone(SCRIPTED_OUTPUTS[step.id])
}

/** Adds a call to the meters and reports any budget threshold it crosses. */
export function meterCall(session, agent, modelId, inputTokens, outputTokens) {
  const cost = session.spend.record(agent, modelId, inputTokens, outputTokens)
  const { budget } = session.mission
  for (const threshold of newlyCrossedThresholds(
    session.spend.pounds,
    budget,
    session.crossedThresholds
  )) {
    session.crossedThresholds.add(threshold)
    const percent = threshold * 100
    record(session, {
      type: 'budget.threshold',
      actor: PLATFORM_GATEWAY,
      summary: `Spend passed ${percent}% of the mission budget`,
      data: {
        pct: percent,
        spent: Number(session.spend.pounds.toFixed(4)),
        budget
      }
    })
    const cheaper =
      threshold === 0.75 ? '. Non-critical tasks move to cheaper models.' : ''
    notify(
      session,
      threshold >= 0.9 ? 'warn' : 'info',
      `Spend passed ${percent}% of the budget (${formatMoney(session.spend.pounds)} of ${formatMoney(budget)})${cheaper}`
    )
  }
  return cost
}

function runIndependentCheck(session, output) {
  const { output: checked, ruleTests } = addAutomatedChecks(output, {
    rules: session.artefacts.rules?.data,
    content: session.artefacts.content?.data
  })
  const passed = ruleTests.filter((test) => test.pass).length
  record(session, {
    type: 'tool.call',
    actor: agentActor(agentById('checker')),
    summary: `Independent checker ran rules-engine tests: ${passed} of ${ruleTests.length} pass`,
    data: { tool: 'rules-engine', tests: ruleTests }
  })
  return checked
}

async function commitArtefact(session, step, agent, output, prompt, span) {
  const decision = await session.gateway.check(
    agent,
    { kind: 'tool', tool: 'mission-repo', action: 'propose', quiet: true },
    span
  )
  let committedBy = agent.name
  let isDraft = false
  if (!decision.allow && decision.rule === 'autonomy') {
    const answer = await session.ui.askPerson({
      title: `${agent.name} is at L0 (read-only)`,
      body: `It drafted ${step.title} but can't write to the mission repository. A person can accept the draft into the repository.`,
      options: [
        { id: 'accept', label: 'Accept the draft' },
        { id: 'leave', label: 'Leave as a draft', kind: 'secondary' }
      ]
    })
    record(session, {
      type: 'approval',
      actor: person(session),
      summary:
        answer.choice === 'accept'
          ? `Accepted ${agent.name}'s draft into the repository`
          : `Left ${agent.name}'s output as a draft`,
      data: { step: step.id, decision: answer.choice, ms: answer.milliseconds }
    })
    if (answer.choice === 'accept') committedBy = person(session).name
    else isDraft = true
  } else if (!decision.allow) {
    isDraft = true
  }
  const previous = session.artefacts[step.id]
  const version = previous ? previous.version + 1 : 1
  session.artefacts[step.id] = {
    step: step.id,
    agent: agent.id,
    data: output,
    version,
    committedBy,
    isDraft,
    at: session.clock.elapsed(),
    prompt,
    model: agent.model
  }
  const toolSpan = session.tracer.start('execute_tool mission-repo.propose', {
    parent: span,
    kind: 'tool',
    family: agent.family,
    attributes: {
      'gen_ai.operation.name': 'execute_tool',
      'gen_ai.tool.name': 'mission-repo'
    }
  })
  session.tracer.end(toolSpan)
  const actor =
    !isDraft && committedBy !== agent.name ? person(session) : agentActor(agent)
  record(session, {
    type: 'artefact.commit',
    actor,
    summary: `${step.title} v${version} ${isDraft ? 'kept as a draft' : 'committed to the mission repository'}`,
    data: { step: step.id, version, draft: isDraft },
    span: toolSpan
  })
  if (PROTOTYPE_STEPS.includes(step.id)) session.prototypeVersion++
  if (
    step.id === 'design' &&
    session.artefacts.rules &&
    !session.prototypeReady &&
    !session.prototypeSeen
  ) {
    session.prototypeReady = true
    session.ui.toast(
      'The prototype is ready to try: open the Prototype tab',
      'success'
    )
  }
}

async function runMergeStep(session, step, developer) {
  session.stepStatus[step.id] = 'working'
  narrate(
    session,
    'The pull request goes for merging. The independent checker must have passed it first.'
  )
  const merged = await mergePullRequest(session, step, developer)
  session.stepStatus[step.id] = merged ? 'done' : 'blocked'
  narrate(
    session,
    merged
      ? `Pull request #1 merged (${session.merge.how}).`
      : 'Pull request #1 was not merged.',
    merged ? '' : 'stop'
  )
  return merged
}

async function mergePullRequest(session, step, developer) {
  const span = session.tracer.start('merge pull request #1', {
    parent: session.phaseSpans[step.phase],
    kind: 'agent',
    family: developer.family,
    attributes: {
      'squad.step': 'merge',
      'defra.autonomy': levelOf(session, developer)
    }
  })
  const pullRequest = session.artefacts.build
  const check = session.artefacts.check?.data
  if (!pullRequest) {
    session.tracer.end(span, 'denied')
    return false
  }
  if (!check || String(check.verdict).toLowerCase() !== 'pass') {
    session.tracer.end(span, 'denied', {
      'defra.gateway.rule': 'squad/no-merge-without-check'
    })
    record(session, {
      type: 'gateway.decision',
      actor: PLATFORM_GATEWAY,
      summary:
        'Refused: merge of PR #1 · the independent checker has not passed it',
      data: { decision: 'deny', rule: 'squad/no-merge-without-check' },
      span
    })
    notify(
      session,
      'warn',
      'Merge refused: the independent checker has not passed the pull request'
    )
    return false
  }
  const level = levelOf(session, developer)
  if (levelIndex(level) >= levelIndex('L3')) {
    const decision = await session.gateway.check(
      developer,
      { kind: 'tool', tool: 'mission-repo', action: 'merge' },
      span
    )
    if (decision.allow) {
      session.merge = {
        by: developer.name,
        how: 'L3 within bounds; sampled review'
      }
      record(session, {
        type: 'artefact.merge',
        actor: agentActor(developer),
        summary:
          'PR #1 merged by the developer agent within bounds (L3); flagged for sampled review',
        data: { pr: 1 },
        span
      })
      session.tracer.end(span)
      return true
    }
  }
  const actsWithApproval = levelIndex(level) >= levelIndex('L2')
  const redTeamFindings = session.artefacts.redteam?.data.findings?.length ?? 0
  const answer = await session.ui.askPerson({
    title: actsWithApproval
      ? "Approve the developer agent's merge of PR #1?"
      : 'Merge PR #1 as a person?',
    body: mergeQuestionBody(
      pullRequest.data.pr_title || 'Pull request #1',
      redTeamFindings,
      level
    ),
    options: [
      { id: 'merge', label: actsWithApproval ? 'Approve merge' : 'Merge' },
      { id: 'hold', label: 'Hold', kind: 'secondary' }
    ],
    reasonRequiredFor: ['hold']
  })
  session.approvals.unshift({
    what: 'Merge PR #1',
    choice: answer.choice,
    reason: answer.reason,
    milliseconds: answer.milliseconds,
    at: session.clock.elapsed()
  })
  flagFastDecision(session, answer)
  if (answer.choice !== 'merge') {
    record(session, {
      type: 'approval',
      actor: person(session),
      summary: 'Merge of PR #1 held',
      data: { reason: answer.reason },
      span
    })
    session.tracer.end(span, 'denied')
    return false
  }
  if (actsWithApproval) {
    await session.gateway.check(
      developer,
      { kind: 'tool', tool: 'mission-repo', action: 'merge' },
      span
    )
  }
  session.merge = actsWithApproval
    ? { by: `${developer.name} with approval`, how: 'L2 act with approval' }
    : { by: person(session).name, how: 'L1: a person merged' }
  record(session, {
    type: 'artefact.merge',
    actor: actsWithApproval ? agentActor(developer) : person(session),
    summary: `PR #1 merged (${session.merge.how})`,
    data: { pr: 1, decision_ms: answer.milliseconds },
    span
  })
  session.tracer.end(span)
  return true
}

function mergeQuestionBody(title, redTeamFindings, level) {
  return html`<p class="govuk-body"><strong>${title}</strong></p>
    <p class="govuk-body">
      Independent checker: <strong>pass</strong>. Red team: ${redTeamFindings}
      findings.
    </p>
    <p class="govuk-body-s">
      The developer agent is at ${level}: ${levelById(level).description}.
    </p>`
}

/** Very fast approvals are flagged for review: people may be rubber-stamping. */
export function flagFastDecision(session, answer) {
  if (answer.milliseconds >= FAST_DECISION_MS || answer.choice === 'stop') {
    return
  }
  const seconds = formatSeconds(answer.milliseconds)
  record(session, {
    type: 'oversight.note',
    actor: agentActor(agentById('log-reader')),
    summary: `Approval fatigue: a decision was made in ${seconds} s`,
    data: { ms: answer.milliseconds }
  })
  notify(
    session,
    'warn',
    `Decided in ${seconds} s. The log reader flags very fast approvals for review.`
  )
}

function gateNumber(phase) {
  return phase.gate.split('·')[0].trim()
}

export async function openGate(session, phase) {
  const isLast = phase.id === PHASES[PHASES.length - 1].id
  const span = session.tracer.start(`human_review ${phase.gate}`, {
    parent: session.rootSpan,
    kind: 'gate',
    family: 'human',
    attributes: { 'squad.gate': phase.gate }
  })
  session.gateStatus[phase.id] = { state: 'waiting' }
  narrate(
    session,
    `Waiting for you: ${phase.gate}. Read what the agents produced, then decide.`,
    'wait'
  )
  record(session, {
    type: 'gate.open',
    actor: ORCHESTRATOR,
    summary: `${phase.gate} opened`,
    data: { gate: phase.gate },
    span
  })

  const answer = await session.ui.askPerson({
    title: phase.gate,
    body: gateEvidence(phase, session),
    gate: true,
    options: isLast
      ? [
          { id: 'approve', label: 'Scale: take to route to production' },
          { id: 'iterate', label: 'Iterate', kind: 'secondary' },
          { id: 'stop', label: 'Bin', kind: 'stop' }
        ]
      : [
          { id: 'approve', label: 'Approve' },
          {
            id: 'iterate',
            label: 'Send back with feedback',
            kind: 'secondary'
          },
          { id: 'stop', label: 'Stop the mission', kind: 'stop' }
        ],
    reasonRequiredFor: ['iterate', 'stop'],
    reasonLabel: 'Your decision and reasons'
  })

  session.tracer.end(span, 'ok', {
    'squad.decision': answer.choice,
    'squad.decision_ms': answer.milliseconds
  })
  record(session, {
    type: 'gate.decision',
    actor: person(session),
    summary: `${phase.gate}: ${answer.choice}${answer.reason ? ' · ' + answer.reason : ''}`,
    data: {
      gate: phase.gate,
      decision: answer.choice,
      reason: answer.reason,
      ms: answer.milliseconds
    },
    span
  })
  session.approvals.unshift({
    what: phase.gate,
    choice: answer.choice,
    reason: answer.reason,
    milliseconds: answer.milliseconds,
    at: session.clock.elapsed()
  })
  flagFastDecision(session, answer)
  session.gateStatus[phase.id] = {
    state: answer.choice,
    milliseconds: answer.milliseconds,
    reason: answer.reason
  }
  narrate(
    session,
    gateNarration(phase, answer),
    answer.choice === 'stop' ? 'stop' : ''
  )
  if (answer.choice === 'iterate') {
    session.evaluationCases.push({ from: phase.gate, note: answer.reason })
    record(session, {
      type: 'eval.case',
      actor: agentActor(agentById('feedback')),
      summary:
        'Feedback gatherer saved the gate feedback as an evaluation case',
      data: { gate: phase.gate, note: answer.reason }
    })
  }
  return answer
}

function gateNarration(phase, answer) {
  if (answer.choice === 'approve') {
    return `You approved ${gateNumber(phase)}. ${phase.nextIfApproved}`
  }
  if (answer.choice === 'iterate') {
    return `You sent ${phase.name} back: "${answer.reason}". The agents will try again with your feedback.`
  }
  return `You stopped the mission at ${gateNumber(phase)}.`
}

export async function finishMission(session, status) {
  session.status = status
  if (status === 'complete') session.phase = 'handover'
  session.tracer.end(session.rootSpan, status === 'complete' ? 'ok' : 'stopped')
  session.tracer.endAllOpen('stopped')
  const { spend } = session
  record(session, {
    type: 'mission.end',
    actor: ORCHESTRATOR,
    summary: `Mission ${status}`,
    data: {
      status,
      spend: {
        gbp: Number(spend.pounds.toFixed(4)),
        tokens: spend.tokens,
        carbon_g: Number(spend.carbonGrams.toFixed(2)),
        water_ml: Number(spend.waterMl.toFixed(1))
      }
    }
  })
  for (const agent of AGENTS) {
    if (['queued', 'thinking'].includes(session.agentStatus[agent.id])) {
      session.agentStatus[agent.id] = 'idle'
    }
  }
  const complete = status === 'complete'
  narrate(
    session,
    complete
      ? 'Mission complete. The handover pack is ready: try the prototype, or replay the mission from the audit record.'
      : `Mission ${status}. Everything up to this point is in the audit record.`,
    complete ? 'done' : 'stop'
  )
  session.ui.toast(
    complete ? 'Mission complete: handover pack ready' : `Mission ${status}`,
    complete ? 'success' : 'warning'
  )
  await session.log.settled()
  session.ui.changed()
}
