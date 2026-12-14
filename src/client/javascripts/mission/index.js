import { createSession, isRunning } from './session.js'
import { MissionPage } from './page.js'
import { DialogQueue } from '../common/dialog.js'
import { createToaster } from '../common/toasts.js'
import { createClock, sleep } from '../common/timing.js'
import { sha256Hex } from '../common/hash.js'
import { randomHex } from '../common/random.js'
import { copyText } from '../common/clipboard.js'

/**
 * Starts the mission page inside `root`, the element marked
 * `data-module="app-mission"`.
 */
export function initMissionPage(root) {
  const clock = createClock()
  const overlay = root.querySelector('[data-dialog-overlay]')
  const overlayStop = root.querySelector('[data-dialog-stop]')
  const toast = createToaster(root.querySelector('[data-toasts]'))
  let page = null
  let session = null

  const dialogs = new DialogQueue({
    overlay,
    clock,
    onOpen: () => {
      overlayStop.hidden = !isRunning(session) || session.killSwitches.mission
    }
  })

  const ui = {
    askPerson: (request) => dialogs.ask(request),
    answerAllQuestions: (choice, reason) => {
      dialogs.answerAll(choice, reason)
      page.parts.backToDecision.hidden = true
    },
    hideQuestion: () => dialogs.hide(),
    showQuestion: () => dialogs.reveal(),
    toast,
    changed: () => page?.changed(),
    navigate: (view) => {
      root.ownerDocument.defaultView.location.hash = view
    },
    copy: (text, message) => copyText(text, message, toast),
    startReplay: (interval) => page.startReplay(interval),
    toggleReplay: (interval) => page.toggleReplay(interval)
  }

  session = createSession({
    clock,
    hash: sha256Hex,
    randomHex,
    sleep,
    random: Math.random,
    ui
  })
  page = new MissionPage(root, session)
  page.ui = ui
  page.start()
  return { session, page, dialogs }
}
