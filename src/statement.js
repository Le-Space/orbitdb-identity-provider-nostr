import { NOSTR_IDENTITY_KIND, STATEMENT_VERSION } from './constants.js';
import { isHex } from './hex.js';

// A host name, optionally with a port: lowercase letters, digits, dots and hyphens.
const LABEL = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
const APP = new RegExp(`^${LABEL}(?:\\.${LABEL})*(?::[0-9]{1,5})?$`);
const MAX_DATA_LENGTH = 1024;

/**
 * An app is named by its host, e.g. `pad.le-space.de` or `localhost:5173`. The name goes into
 * the statement's `app` tag and its readable sentence, so it is kept to characters that cannot
 * break either.
 * @param {unknown} app
 */
export function isAppName(app) {
  return typeof app === 'string' && app.length <= 253 && APP.test(app);
}

/** The one sentence the person reads in the extension's window. Rebuilt by every verifier. */
export function statementContent(app) {
  return `Let this browser write as me in ${app}.`;
}

/**
 * `data` is exactly what OrbitDB hands to `signIdentity`: the device key's public key followed by
 * its signature of the id, both hex. It stays out of the readable sentence: extensions show only
 * a few lines of content, and hex would fill them.
 */
export function statementTags(app, data) {
  return [
    ['app', app],
    ['data', data],
    ['v', STATEMENT_VERSION],
  ];
}

/**
 * The unsigned event a provider asks the extension to sign.
 * @param {{ app: string, data: string, createdAt?: number }} options
 */
export function buildStatement({ app, data, createdAt = Math.floor(Date.now() / 1000) }) {
  if (!isAppName(app)) {
    throw new TypeError('app must be a lowercase host name, e.g. "pad.le-space.de"');
  }
  if (!isHex(data) || data.length > MAX_DATA_LENGTH) {
    throw new TypeError('data must be lowercase hex: OrbitDB passes publicKey + signatures.id');
  }
  if (!Number.isSafeInteger(createdAt) || createdAt < 0) {
    throw new TypeError('createdAt must be unix seconds');
  }
  return {
    kind: NOSTR_IDENTITY_KIND,
    created_at: createdAt,
    tags: statementTags(app, data),
    content: statementContent(app),
  };
}
