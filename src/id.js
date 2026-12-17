import { fromHex, isHex } from './hex.js';

const PREFIX = 'did:nostr:';

/**
 * The OrbitDB id of a Nostr key: `did:nostr:` and the x-only public key as 64 lowercase hex
 * characters (https://nostrcg.github.io/did-nostr/). One spelling per key, so one person never
 * has two ids in a write list.
 * @param {string} pubkey what NIP-07's `getPublicKey()` returns
 */
export function idFromPubkey(pubkey) {
  if (!isHex(pubkey, 64)) {
    throw new TypeError('a Nostr public key is 64 lowercase hex characters');
  }
  return PREFIX + pubkey;
}

/**
 * The public key inside an id, or `null` for anything that is not exactly
 * `did:nostr:<64 lowercase hex>`.
 * @param {unknown} id
 */
export function pubkeyFromId(id) {
  if (typeof id !== 'string' || !id.startsWith(PREFIX)) return null;
  const pubkey = id.slice(PREFIX.length);
  return isHex(pubkey, 64) ? pubkey : null;
}

/**
 * NIP-19 `npub`, for showing an id to people. Never use it as an id.
 * @param {string} id `did:nostr:<hex>`
 */
export function npubFromId(id) {
  const pubkey = pubkeyFromId(id);
  if (!pubkey) throw new TypeError('not a did:nostr id');
  return bech32Encode('npub', fromHex(pubkey));
}

// bech32 (BIP-173), encoding only: NIP-19 npub uses it, not bech32m.
const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const GENERATOR = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

function polymod(values) {
  let chk = 1;
  for (const value of values) {
    const top = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ value;
    for (let i = 0; i < 5; i++) if ((top >> i) & 1) chk ^= GENERATOR[i];
  }
  return chk;
}

function bech32Encode(prefix, bytes) {
  const words = [];
  let acc = 0;
  let bits = 0;
  for (const byte of bytes) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      words.push((acc >> bits) & 31);
    }
  }
  if (bits > 0) words.push((acc << (5 - bits)) & 31);
  const expanded = [
    ...[...prefix].map((c) => c.charCodeAt(0) >> 5),
    0,
    ...[...prefix].map((c) => c.charCodeAt(0) & 31),
  ];
  const mod = polymod([...expanded, ...words, 0, 0, 0, 0, 0, 0]) ^ 1;
  const checksum = [0, 1, 2, 3, 4, 5].map((i) => (mod >> (5 * (5 - i))) & 31);
  return prefix + '1' + [...words, ...checksum].map((w) => CHARSET[w]).join('');
}
