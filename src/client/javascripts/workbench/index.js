import { WorkbenchPage } from './page.js'
import { createClock, sleep } from '../common/timing.js'
import { createToaster } from '../common/toasts.js'

/**
 * Starts the workbench tour inside `root`, the element marked
 * `data-module="app-workbench"`.
 */
export function initWorkbenchPage(root) {
  const page = new WorkbenchPage(root, {
    clock: createClock(),
    sleep,
    toast: createToaster(root.querySelector('[data-toasts]')),
    confirm: (message) => root.ownerDocument.defaultView.confirm(message)
  })
  page.start()
  return page
}
