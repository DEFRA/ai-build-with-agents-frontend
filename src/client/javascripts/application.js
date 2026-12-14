import {
  createAll,
  Button,
  Checkboxes,
  ErrorSummary,
  Radios,
  SkipLink
} from 'govuk-frontend'
import cookies from './cookies.js'
import { initClip } from './clip.js'

cookies.init()

createAll(Button)
createAll(Checkboxes)
createAll(ErrorSummary)
createAll(Radios)
createAll(SkipLink)

const clip = document.querySelector('[data-module="app-clip"]')
if (clip) initClip(clip)

// The interactive pages load their code only where they are used.
const missionRoot = document.querySelector('[data-module="app-mission"]')
if (missionRoot) {
  import('./mission/index.js').then(({ initMissionPage }) =>
    initMissionPage(missionRoot)
  )
}

const workbenchRoot = document.querySelector('[data-module="app-workbench"]')
if (workbenchRoot) {
  import('./workbench/index.js').then(({ initWorkbenchPage }) =>
    initWorkbenchPage(workbenchRoot)
  )
}
