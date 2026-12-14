import { LEVELS } from './data.js'

export const HIGHEST_REACHABLE_LEVEL = 'L3'

export function levelIndex(levelId) {
  return LEVELS.findIndex((level) => level.id === levelId)
}

export function levelById(levelId) {
  return LEVELS.find((level) => level.id === levelId)
}

export function levelLabel(levelId) {
  return `${levelById(levelId).name} (${levelId})`
}
