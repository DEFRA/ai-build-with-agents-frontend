export function copyText(
  text,
  message,
  toast,
  clipboard = globalThis.navigator?.clipboard
) {
  return Promise.resolve(clipboard?.writeText(text)).then(
    () => toast(message, 'success'),
    () => toast('Copy was blocked by the browser', 'warning')
  )
}
