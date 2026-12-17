const HEX = /^(?:[0-9a-f]{2})*$/;

/** @param {Uint8Array} bytes */
export function toHex(bytes) {
  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}

/**
 * Lowercase hex only, so that one value has one spelling.
 * @param {string} hex
 */
export function fromHex(hex) {
  if (typeof hex !== 'string' || !HEX.test(hex)) {
    throw new TypeError('expected lowercase hex');
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/** @param {unknown} value @param {number} [length] number of hex characters */
export function isHex(value, length) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    HEX.test(value) &&
    (length === undefined || value.length === length)
  );
}
