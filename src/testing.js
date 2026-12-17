// For tests only: a NIP-07 signer in software. It holds its secret key in memory and signs
// whatever it is handed, like an extension whose user approves every request. Never give it a
// real key. Nothing else in the package imports this module.
import { schnorr } from '@noble/curves/secp256k1.js';
import { getEventHash } from './event.js';
import { fromHex, toHex } from './hex.js';

/**
 * @param {{ secretKey?: string }} [options] 64 lowercase hex characters; random if left out
 */
export function createSoftwareSigner({ secretKey } = {}) {
  const key = secretKey === undefined ? schnorr.utils.randomSecretKey() : fromHex(secretKey);
  const pubkey = toHex(schnorr.getPublicKey(key));
  return {
    pubkey,
    async getPublicKey() {
      return pubkey;
    },
    async signEvent(template) {
      const event = {
        kind: template.kind,
        created_at: template.created_at,
        tags: template.tags,
        content: template.content,
        pubkey,
      };
      const id = await getEventHash(event);
      return { ...event, id, sig: toHex(schnorr.sign(fromHex(id), key)) };
    },
  };
}
