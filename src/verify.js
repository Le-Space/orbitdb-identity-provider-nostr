import { IDENTITY_TYPE, MAX_STATEMENT_LENGTH, NOSTR_IDENTITY_KIND } from './constants.js';
import { getEventHash } from './event.js';
import { isHex } from './hex.js';
import { pubkeyFromId } from './id.js';
import { verifySchnorr } from './schnorr.js';
import { isAppName, statementContent, statementTags } from './statement.js';

const EVENT_FIELDS = ['content', 'created_at', 'id', 'kind', 'pubkey', 'sig', 'tags'].join();

/** @type {{ apps: string[], anyApp: boolean } | null} */
let accepted = null;

/**
 * Which apps' statements this peer accepts. OrbitDB calls a provider's `verifyIdentity` with the
 * identity alone, so the answer has to be set up front, once, before any database opens.
 *
 * An app accepts its own name(s): `{ apps: ['pad.le-space.de'] }`. A statement another site
 * obtained for itself then does not let that site write here. If an app moves to another host,
 * keep the old name in the list, or what was written under it stops verifying.
 *
 * A relay that keeps databases for several apps passes `{ anyApp: true }`: it only decides what
 * to keep, and every app checks again.
 *
 * @param {{ apps?: string[], anyApp?: boolean }} options
 */
export function configureNostrIdentity(options) {
  accepted = normalisePolicy(options);
}

function normalisePolicy({ apps, anyApp = false } = {}) {
  if (anyApp === true) {
    if (apps !== undefined) throw new TypeError('pass either apps or anyApp, not both');
    return { apps: [], anyApp: true };
  }
  if (!Array.isArray(apps) || apps.length === 0 || !apps.every(isAppName)) {
    throw new TypeError('apps must be a non-empty list of host names, e.g. ["pad.le-space.de"]');
  }
  return { apps: [...apps], anyApp: false };
}

/** Whether `configureNostrIdentity` has been called in this module instance. */
export function isNostrIdentityConfigured() {
  return accepted !== null;
}

const refuse = (reason) => ({ valid: false, reason });

/**
 * Checks that the Nostr key named by `identity.id` signed this package's statement for exactly
 * this device key, in an accepted app. Returns why not, for logs and tests.
 *
 * OrbitDB checks `signatures.id` (the device key's signature of the id) itself before it asks the
 * provider; this function checks only the provider's part.
 *
 * @param {any} identity an OrbitDB identity document
 * @param {{ apps?: string[], anyApp?: boolean }} [options] overrides configureNostrIdentity
 * @returns {Promise<{ valid: true, app: string, pubkey: string } | { valid: false, reason: string }>}
 */
export async function checkNostrIdentity(identity, options) {
  const policy = options ? normalisePolicy(options) : accepted;
  if (!policy) {
    return refuse('no accepted apps: call configureNostrIdentity({ apps }) or ({ anyApp: true })');
  }
  if (!identity || typeof identity !== 'object') return refuse('not an identity document');
  if (identity.type !== IDENTITY_TYPE) return refuse(`type is not "${IDENTITY_TYPE}"`);

  const pubkey = pubkeyFromId(identity.id);
  if (!pubkey) return refuse('id is not did:nostr:<64 lowercase hex>');

  const { publicKey, signatures } = identity;
  if (!isHex(publicKey) || !isHex(signatures?.id)) {
    return refuse('publicKey or signatures.id is not lowercase hex');
  }
  const data = publicKey + signatures.id;

  return checkStatement(signatures.publicKey, { pubkey, data, policy });
}

/**
 * The provider's part of the check, for a statement already taken out of an identity document:
 * `statement` is the signed event as JSON, `pubkey` the key the id names, `data` what OrbitDB
 * handed to `signIdentity`. The provider runs it on its own statement before returning it.
 *
 * @param {unknown} statement
 * @param {{ pubkey: string, data: string, policy: { apps: string[], anyApp: boolean } }} expected
 */
export async function checkStatement(statement, { pubkey, data, policy }) {
  if (typeof statement !== 'string' || statement.length > MAX_STATEMENT_LENGTH) {
    return refuse('statement is missing or too long');
  }
  let event;
  try {
    event = JSON.parse(statement);
  } catch {
    return refuse('statement is not JSON');
  }
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    return refuse('statement is not an event');
  }
  if (Object.keys(event).sort().join() !== EVENT_FIELDS) {
    return refuse('statement has other fields than a NIP-01 event');
  }

  // The event's own fields are only compared, never trusted: the id below is computed from the
  // statement this identity requires, and the signature has to be over that.
  if (event.pubkey !== pubkey)
    return refuse('statement is signed by another key than the id names');
  if (event.kind !== NOSTR_IDENTITY_KIND)
    return refuse(`statement is not kind ${NOSTR_IDENTITY_KIND}`);
  if (!Number.isSafeInteger(event.created_at) || event.created_at < 0) {
    return refuse('created_at is not unix seconds');
  }

  const appTag = Array.isArray(event.tags) ? event.tags[0] : undefined;
  const app = Array.isArray(appTag) && appTag[0] === 'app' ? appTag[1] : undefined;
  if (!isAppName(app)) return refuse('statement names no app');
  if (!policy.anyApp && !policy.apps.includes(app)) {
    return refuse(`statement is for ${app}, which is not accepted here`);
  }

  const expected = {
    pubkey,
    created_at: event.created_at,
    kind: NOSTR_IDENTITY_KIND,
    tags: statementTags(app, data),
    content: statementContent(app),
  };
  const dataTag = event.tags[1];
  if (!Array.isArray(dataTag) || dataTag[0] !== 'data' || dataTag[1] !== data) {
    return refuse('statement is for another device key');
  }
  if (JSON.stringify(event.tags) !== JSON.stringify(expected.tags)) {
    return refuse('statement tags are not the expected ones');
  }
  if (event.content !== expected.content) {
    return refuse('statement content is not the expected sentence');
  }

  const id = await getEventHash(expected);
  if (event.id !== id) return refuse('event id does not match the statement');
  if (!isHex(event.sig, 128) || !verifySchnorr(event.sig, id, pubkey)) {
    return refuse('signature is not valid');
  }
  return { valid: true, app, pubkey };
}

/**
 * `checkNostrIdentity`, as the yes/no answer OrbitDB expects from `verifyIdentity`.
 * @param {any} identity
 * @param {{ apps?: string[], anyApp?: boolean }} [options]
 */
export async function verifyNostrIdentity(identity, options) {
  return (await checkNostrIdentity(identity, options)).valid;
}
