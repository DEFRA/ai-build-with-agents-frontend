export function randomHex(length, cryptoSource = globalThis.crypto) {
  const bytes = new Uint8Array(Math.ceil(length / 2))
  cryptoSource.getRandomValues(bytes)
  return [...bytes]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, length)
}
