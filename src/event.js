import { toHex } from './hex.js';

/**
 * NIP-01 serialisation: `[0, pubkey, created_at, kind, tags, content]` as JSON without
 * whitespace. `JSON.stringify` matches NIP-01's escaping rules for every string this package
 * builds (hex, app names and a fixed sentence), which is all the verifier ever hashes.
 */
export function serializeEvent({ pubkey, created_at, kind, tags, content }) {
  return JSON.stringify([0, pubkey, created_at, kind, tags, content]);
}

/** The NIP-01 event id: SHA-256 of the serialisation, lowercase hex. Uses WebCrypto. */
export async function getEventHash(event) {
  const bytes = new TextEncoder().encode(serializeEvent(event));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return toHex(new Uint8Array(digest));
}
