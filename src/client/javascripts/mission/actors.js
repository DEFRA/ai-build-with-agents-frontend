/**
 * Who did something, as written into the audit record.
 */

export const PLATFORM_GATEWAY = {
  type: 'platform',
  id: 'gateway',
  name: 'Platform gateway'
}

export const ORCHESTRATOR = {
  type: 'platform',
  id: 'orchestrator',
  name: 'Orchestrator'
}

export function agentActor(agent) {
  return {
    type: 'agent',
    id: agent.id,
    name: agent.name,
    version: agent.version,
    family: agent.family,
    register: agent.registerId
  }
}

export function personActor(role) {
  return { type: 'human', id: 'squad-member', name: `You (${role})` }
}
