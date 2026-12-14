import { FAMILIES } from './data.js'

/**
 * Kill switches sit outside the agents. Scopes: everything, this mission, a
 * family, an agent, a model or a tool.
 */
export class KillSwitches {
  constructor() {
    this.reset()
  }

  reset() {
    this.global = false
    this.mission = false
    this.family = {}
    this.agent = {}
    this.model = {}
    this.tool = {}
  }

  isOn(scope, key) {
    return scope === 'global' || scope === 'mission'
      ? this[scope]
      : Boolean(this[scope][key])
  }

  set(scope, key, on) {
    if (scope === 'global' || scope === 'mission') {
      this[scope] = on
    } else {
      this[scope][key] = on
    }
  }

  /** Names what stops this agent's request, or null if nothing does. */
  whatStops(agent, request) {
    if (this.global) return 'Everything'
    if (this.mission) return 'Mission'
    if (this.family[agent.family]) return `${familyName(agent.family)} family`
    if (this.agent[agent.id]) return agent.name
    if (request.kind === 'model' && this.model[agent.model]) {
      return `Model "${agent.model}"`
    }
    if (request.kind === 'tool' && this.tool[request.tool]) {
      return `Tool "${request.tool}"`
    }
    return null
  }
}

function familyName(familyId) {
  return FAMILIES.find((family) => family.id === familyId)?.name ?? 'Family'
}

export function killSwitchLabel(scope, key, agents) {
  switch (scope) {
    case 'global':
      return 'Everything'
    case 'mission':
      return 'This mission'
    case 'family':
      return `${familyName(key)} family`
    case 'agent':
      return agents.find((agent) => agent.id === key)?.name ?? key
    case 'model':
      return `Model "${key}"`
    default:
      return `Tool "${key}"`
  }
}

/** Whether a running step's agent falls under this switch. */
export function switchCovers(scope, key, agent) {
  return (
    scope === 'global' ||
    scope === 'mission' ||
    (scope === 'family' && agent.family === key) ||
    (scope === 'agent' && agent.id === key) ||
    (scope === 'model' && agent.model === key)
  )
}
