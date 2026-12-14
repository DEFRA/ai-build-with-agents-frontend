import {
  ACTION_MIN_LEVEL,
  HOLDING_NUMBER_PATTERN,
  INJECTION_PATTERNS,
  REGISTERED_TOOLS,
  SENSITIVE_LOCATION_PATTERN
} from './data.js'
import { PLATFORM_GATEWAY } from './actors.js'
import { levelIndex } from './levels.js'
import { formatMoney } from '../common/format.js'

/**
 * The simulated platform gateway. Every model call and tool use goes through
 * it. `decideRequest` holds the rules, in order; `PlatformGateway` adds the
 * span, the audit record, the 90% budget decision and injection flagging.
 */

export const BUDGET_PAUSE_SHARE = 0.9

export function routeFor(agent, classification) {
  const tier =
    classification === 'open' && agent.model === 'fast' ? 'global' : 'uk-cloud'
  let where = 'AWS Bedrock · London (eu-west-2)'
  if (tier === 'global') {
    where = 'Bedrock cross-region (global)'
  } else if (agent.modelRole === 'checker') {
    where = 'Microsoft Foundry · UK South'
  }
  return { tier, where }
}

export function looksSensitive(text) {
  return (
    HOLDING_NUMBER_PATTERN.test(text) || SENSITIVE_LOCATION_PATTERN.test(text)
  )
}

export function looksLikeInjection(text) {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text))
}

const refuse = (rule, reason) => ({ allow: false, rule, reason })
const allow = (rule, reason, extra = {}) => ({
  allow: true,
  rule,
  reason,
  ...extra
})

function decideToolRequest(agent, request, level) {
  if (!REGISTERED_TOOLS.includes(request.tool)) {
    return refuse(
      'red-line-3',
      `"${request.tool}" is not a registered MCP server`
    )
  }
  if (!agent.tools.includes(request.tool)) {
    return refuse(
      'least-privilege',
      `${agent.name} is not granted "${request.tool}"`
    )
  }
  if (request.production) {
    return refuse(
      'red-line-4',
      'no production credentials or live systems in the lab'
    )
  }
  if (request.publicFacing) {
    return refuse(
      'red-line-2',
      "anything public needs a named official's approval first"
    )
  }
  const needed = ACTION_MIN_LEVEL[request.action] ?? 'L1'
  if (levelIndex(level) < levelIndex(needed)) {
    return refuse(
      'autonomy',
      `${level} cannot ${request.action.replace('_', ' ')} (needs ${needed})`
    )
  }
  return allow(
    'registered-tool',
    `${request.tool}.${request.action} within ${level}`
  )
}

/**
 * The gateway's rules, first match wins. `situation` describes the mission
 * at the moment of the request.
 */
export function decideRequest(agent, request, situation) {
  const stoppedBy = situation.killSwitches.whatStops(agent, request)
  if (stoppedBy) {
    return refuse('kill-switch', `kill switch on (${stoppedBy})`)
  }
  if (situation.watchExpired) {
    return refuse('dead-mans-switch', 'no one is on watch (lease expired)')
  }
  const classification = request.classification ?? situation.classification
  if (classification === 'sensitive') {
    return refuse('red-line-6', 'sensitive locations never leave the lab')
  }
  if (request.text && looksSensitive(request.text)) {
    return refuse(
      'red-line-6',
      'content looks like a sensitive location or holding number'
    )
  }
  if (request.kind === 'tool') {
    return decideToolRequest(agent, request, situation.level)
  }
  const route = routeFor(agent, situation.classification)
  const tier = request.forceTier ?? route.tier
  if (classification === 'personal' && tier === 'global') {
    return refuse('red-line-1', 'personal data must stay on UK-only models')
  }
  if (situation.budget) {
    const committed = situation.spent + situation.reserved
    if (
      committed >= BUDGET_PAUSE_SHARE * situation.budget &&
      !situation.budgetPauseLifted
    ) {
      return { needsBudgetDecision: true }
    }
    const projected = committed + (request.estimate ?? 0)
    if (projected >= situation.budget) {
      return refuse(
        'budget-100',
        `hard stop: this call would pass the budget (${formatMoney(projected)} of ${formatMoney(situation.budget)})`
      )
    }
  }
  return allow('route', `routed to ${route.where}`, {
    tier,
    where: route.where
  })
}

export class PlatformGateway {
  /**
   * @param {object} services
   * @param {() => object} services.situation - the mission's current situation
   * @param {(agent: object) => string} services.levelOf
   * @param {(request: object) => Promise<object>} services.askPerson
   * @param {object} services.log - the audit log
   * @param {object} services.tracer
   * @param {(level: string, text: string) => void} services.notify
   * @param {() => object} services.person - the person's audit actor
   */
  constructor(services) {
    Object.assign(this, services)
    this.budgetDecision = null
  }

  async check(agent, request, parentSpan = null) {
    const what =
      request.kind === 'model' ? 'model' : `${request.tool}.${request.action}`
    const span = this.tracer.start(`gateway.check ${what}`, {
      parent: parentSpan,
      kind: 'gateway',
      family: agent.family,
      attributes: {
        'gen_ai.agent.id': agent.registerId ?? agent.id,
        'defra.agent.name': agent.name,
        'defra.autonomy': this.levelOf(agent),
        'defra.request': request.kind
      }
    })
    let decision = decideRequest(agent, request, this.situation(agent))
    if (decision.needsBudgetDecision) {
      const lifted = await this.decideBudgetPause()
      decision = lifted
        ? decideRequest(agent, request, this.situation(agent))
        : refuse('budget-90', 'paused at 90% of budget')
    }
    if (
      decision.allow &&
      request.kind === 'model' &&
      request.text &&
      looksLikeInjection(request.text)
    ) {
      decision.quarantined = true
      this.flagInjection(agent, span)
    }
    return this.record(agent, request, what, decision, span)
  }

  record(agent, request, what, decision, span) {
    const routed =
      decision.rule === 'route'
        ? {
            'defra.hosting.tier': decision.tier,
            'defra.hosting.where': decision.where,
            'defra.model.name': agent.model,
            'defra.model.family': agent.modelRole,
            quarantined: Boolean(decision.quarantined)
          }
        : {}
    this.tracer.end(span, decision.allow ? 'ok' : 'denied', {
      'defra.gateway.decision': decision.allow ? 'allow' : 'deny',
      'defra.gateway.rule': decision.rule,
      ...routed
    })
    this.log.append({
      type: 'gateway.decision',
      actor: PLATFORM_GATEWAY,
      summary: `${decision.allow ? 'Allowed' : 'Refused'}: ${agent.name} · ${request.kind === 'model' ? 'model call' : what} · ${decision.reason}`,
      data: {
        agent: agent.id,
        decision: decision.allow ? 'allow' : 'deny',
        rule: decision.rule,
        reason: decision.reason,
        request: request.kind,
        tool: request.tool ?? null,
        action: request.action ?? null,
        ...routed
      },
      span
    })
    if (!decision.allow && !request.quiet) {
      this.notify('warn', `Gateway refused ${agent.name}: ${decision.reason}`)
    }
    return decision
  }

  /** One question, however many calls are waiting on it. */
  decideBudgetPause() {
    this.budgetDecision ??= this.askPerson(
      budgetPauseQuestion(this.situation())
    ).then((answer) => {
      const lifted = answer.choice === 'go'
      this.log.append({
        type: 'approval',
        actor: this.person(),
        summary: lifted
          ? 'Budget: continue past 90%'
          : 'Budget: kept paused at 90%',
        data: {
          decision: answer.choice,
          reason: answer.reason,
          ms: answer.milliseconds
        }
      })
      this.onBudgetDecision(answer, lifted)
      this.budgetDecision = null
      return lifted
    })
    return this.budgetDecision
  }

  flagInjection(agent, span) {
    this.log.append({
      type: 'injection.detected',
      actor: PLATFORM_GATEWAY,
      summary: `Possible prompt injection in untrusted evidence read by ${agent.name}; wrapped as data and flagged`,
      data: {
        agent: agent.id,
        pattern: 'instruction-like text in untrusted input'
      },
      span
    })
    this.notify(
      'warn',
      'Possible prompt injection found in the evidence. It was passed only to a read-only agent, as data.'
    )
  }
}

export function budgetPauseQuestion({ spent, budget }) {
  return {
    title: 'Budget at 90%: continue?',
    tone: 'warning',
    body: `This mission has spent ${formatMoney(spent)} of ${formatMoney(budget)}. New work is paused until a sponsor decides.`,
    options: [
      { id: 'go', label: 'Continue to 100%' },
      { id: 'keep', label: 'Keep paused', kind: 'secondary' }
    ],
    reasonRequiredFor: ['go']
  }
}
