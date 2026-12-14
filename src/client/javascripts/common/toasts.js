/**
 * Short messages in a polite live region at the bottom right of the page.
 */

const TOAST_LIFETIME_MS = 6000

// More than this and they cover the page: the oldest goes first
const MAX_TOASTS = 3

export function createToaster(container, lifetime = TOAST_LIFETIME_MS) {
  return function showToast(text, kind = '') {
    const toast = container.ownerDocument.createElement('div')
    toast.className = `app-toast${kind ? ' app-toast--' + kind : ''}`
    toast.textContent = text
    container.appendChild(toast)
    while (container.children.length > MAX_TOASTS) {
      container.firstElementChild.remove()
    }
    setTimeout(() => toast.remove(), lifetime)
  }
}
