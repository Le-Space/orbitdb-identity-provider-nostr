// The only module that imports @noble/curves. WebCrypto has no secp256k1, so BIP-340 Schnorr
// cannot be verified with it; this uses the copy @libp2p/crypto already brings into every OrbitDB
// app. Verify only: signing is the extension's business. See SECURITY.md.
import { schnorr } from '@noble/curves/secp256k1.js';
import { fromHex } from './hex.js';

/**
 * BIP-340 verification. Never throws: anything malformed is simply not valid.
 * @param {string} signature 128 lowercase hex characters
 * @param {string} message lowercase hex
 * @param {string} publicKey 64 lowercase hex characters (x-only)
 */
export function verifySchnorr(signature, message, publicKey) {
  try {
    return schnorr.verify(fromHex(signature), fromHex(message), fromHex(publicKey));
  } catch {
    return false;
  }
}
