import { MODELS } from './data.js'

/**
 * Estimates tokens from text length and prices calls with the illustrative
 * rates in the mission data.
 */

export const BUDGET_THRESHOLDS = [0.5, 0.75, 0.9, 1]

export function estimateTokens(text) {
  return Math.max(1, Math.round((text ?? '').length / 4))
}

export function costOfCall(modelId, inputTokens, outputTokens) {
  const model = MODELS[modelId]
  const tokens = inputTokens + outputTokens
  return {
    pounds:
      (inputTokens * model.inputPricePer1k +
        outputTokens * model.outputPricePer1k) /
      1000,
    carbonGrams: (tokens * model.carbonGramsPer1k) / 1000,
    waterMl: (tokens * model.waterMlPer1k) / 1000
  }
}

function emptyTotals() {
  return { pounds: 0, tokens: 0, carbonGrams: 0, waterMl: 0 }
}

export class SpendMeter {
  constructor() {
    this.pounds = 0
    this.inputTokens = 0
    this.outputTokens = 0
    this.carbonGrams = 0
    this.waterMl = 0
    this.byAgent = {}
    this.byFamily = {}
    this.byModel = {}
  }

  get tokens() {
    return this.inputTokens + this.outputTokens
  }

  record(agent, modelId, inputTokens, outputTokens) {
    const cost = costOfCall(modelId, inputTokens, outputTokens)
    this.pounds += cost.pounds
    this.inputTokens += inputTokens
    this.outputTokens += outputTokens
    this.carbonGrams += cost.carbonGrams
    this.waterMl += cost.waterMl
    for (const [breakdown, key] of [
      [this.byAgent, agent.id],
      [this.byFamily, agent.family],
      [this.byModel, modelId]
    ]) {
      const totals = (breakdown[key] ??= emptyTotals())
      totals.pounds += cost.pounds
      totals.tokens += inputTokens + outputTokens
      totals.carbonGrams += cost.carbonGrams
      totals.waterMl += cost.waterMl
    }
    return cost
  }
}

/** The budget thresholds this spend has newly reached. */
export function newlyCrossedThresholds(spent, budget, alreadyCrossed) {
  return BUDGET_THRESHOLDS.filter(
    (threshold) => spent / budget >= threshold && !alreadyCrossed.has(threshold)
  )
}
