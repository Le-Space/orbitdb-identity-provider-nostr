/**
 * Whether a NIP-07 signer is in the page, without asking it anything: this only reads
 * `window.nostr` and looks at which functions it has. No extension shows a window for that.
 *
 * Extensions inject `window.nostr` at different moments (Alby before the page's scripts, nos2x
 * after the document has loaded), so it is looked for again every `intervalMs` until `timeoutMs`
 * has passed. Do not load libraries that put a `window.nostr` of their own into the page
 * (nostr-login, window.nostr.js): this would then find them.
 *
 * @param {{ timeoutMs?: number, intervalMs?: number, target?: any }} [options]
 *   `target` is where to look, `globalThis` by default; tests pass their own.
 * @returns {Promise<{ available: true, nip44: boolean } | { available: false }>}
 */
export async function detectNostrSigner({
  timeoutMs = 1000,
  intervalMs = 100,
  target = globalThis,
} = {}) {
  const usable = () =>
    typeof target.nostr?.getPublicKey === 'function' &&
    typeof target.nostr?.signEvent === 'function';
  const started = Date.now();
  while (!usable() && Date.now() - started < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  if (!usable()) return { available: false };
  const nip44 = target.nostr.nip44;
  return {
    available: true,
    nip44: typeof nip44?.encrypt === 'function' && typeof nip44?.decrypt === 'function',
  };
}
