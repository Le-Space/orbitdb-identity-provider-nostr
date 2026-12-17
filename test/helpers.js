// Test stand-ins. They sign with the same @noble/curves the package verifies with, so the tests
// bring in no other dependency.
import { schnorr, secp256k1 } from '@noble/curves/secp256k1.js';
import { getEventHash } from '../src/event.js';
import { fromHex, toHex } from '../src/hex.js';
import { idFromPubkey } from '../src/id.js';
import { buildStatement } from '../src/statement.js';

export const APP = 'pad.le-space.de';
export const ONLY_PAD = { apps: [APP] };

/**
 * A software NIP-07 signer: signs whatever event it is handed, like an extension whose user
 * approved the request.
 */
export function softwareSigner() {
  const secretKey = schnorr.utils.randomSecretKey();
  const pubkey = toHex(schnorr.getPublicKey(secretKey));
  return {
    pubkey,
    async getPublicKey() {
      return pubkey;
    },
    async signEvent(template) {
      const event = { ...template, pubkey };
      const id = await getEventHash(event);
      return { ...event, id, sig: toHex(schnorr.sign(fromHex(id), secretKey)) };
    },
  };
}

/** A device key like OrbitDB's keystore key: secp256k1, and its DER signature of the id in hex. */
export function deviceKey() {
  const secretKey = secp256k1.utils.randomSecretKey();
  return {
    publicKey: toHex(secp256k1.getPublicKey(secretKey, true)),
    signId: (id) =>
      toHex(secp256k1.sign(new TextEncoder().encode(id), secretKey, { format: 'der' })),
  };
}

/**
 * The identity document OrbitDB would build for `signer` and `device`. `idPubkey` names another
 * key in the id than the one that signs; `template` replaces the statement the provider would ask
 * for; `edit` changes the signed event before it is stored.
 */
export async function makeIdentity({
  signer = softwareSigner(),
  idPubkey = signer.pubkey,
  device = deviceKey(),
  app = APP,
  createdAt = 1797500000,
  template,
  edit,
} = {}) {
  const id = idFromPubkey(idPubkey);
  const idSignature = device.signId(id);
  const data = device.publicKey + idSignature;
  const signed = await signer.signEvent(
    template ? template(data) : buildStatement({ app, data, createdAt })
  );
  const stored = edit ? await edit(structuredClone(signed), data) : signed;
  return {
    identity: {
      id,
      publicKey: device.publicKey,
      signatures: { id: idSignature, publicKey: JSON.stringify(stored) },
      type: 'nostr',
    },
    signer,
    device,
    data,
    signed,
  };
}
