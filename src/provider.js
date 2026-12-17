import { IDENTITY_TYPE } from './constants.js';
import { isHex } from './hex.js';
import { idFromPubkey } from './id.js';
import { buildStatement, isAppName } from './statement.js';
import { checkStatement, isNostrIdentityConfigured, verifyNostrIdentity } from './verify.js';

/**
 * The OrbitDB identity provider. Register it on every peer, at start, together with the apps
 * that peer accepts:
 *
 *   useIdentityProvider(OrbitDBNostrIdentityProviderFunction)
 *   configureNostrIdentity({ apps: ['pad.le-space.de'] })
 *
 * and, behind a click, create an identity with it:
 *
 *   identities.createIdentity({
 *     provider: OrbitDBNostrIdentityProviderFunction({ app: 'pad.le-space.de' }),
 *   })
 *
 * OrbitDB then calls `getId` (the extension's `getPublicKey`) and `signIdentity` (its
 * `signEvent`), each once. Each may show the extension's window.
 *
 * @param {{ signer?: any, app: string, timeoutMs?: number }} options
 *   `signer` is the NIP-07 object, `window.nostr` by default; `app` the host name the statement
 *   is for; `timeoutMs` how long to wait for each answer.
 */
export function OrbitDBNostrIdentityProviderFunction({
  signer = globalThis.nostr,
  app,
  timeoutMs = 120_000,
} = {}) {
  if (!isAppName(app)) {
    throw new TypeError('app must be a lowercase host name, e.g. "pad.le-space.de"');
  }
  if (typeof signer?.getPublicKey !== 'function' || typeof signer?.signEvent !== 'function') {
    throw new Error('no Nostr signer: window.nostr is missing (see detectNostrSigner)');
  }

  return async () => {
    let pubkey;

    const getId = async () => {
      const key = await ask(() => signer.getPublicKey(), 'getPublicKey', timeoutMs);
      if (!isHex(key, 64)) throw new Error('the Nostr extension returned no usable public key');
      pubkey = key;
      return idFromPubkey(key);
    };

    const signIdentity = async (data) => {
      if (!pubkey) throw new Error('getId has to run before signIdentity');
      const signed = await ask(
        () => signer.signEvent(buildStatement({ app, data })),
        'signEvent',
        timeoutMs
      );
      const statement = JSON.stringify(nip01Fields(signed));
      // The same check every peer will run. An extension that changed the event fails here,
      // once and clearly, rather than later on every peer.
      const result = await checkStatement(statement, {
        pubkey,
        data,
        policy: { apps: [app], anyApp: false },
      });
      if (!result.valid) {
        throw new Error(
          result.reason === 'statement is signed by another key than the id names'
            ? 'the Nostr extension signed with another key than it named (was the account switched?)'
            : `the Nostr extension changed the statement: ${result.reason}`
        );
      }
      return statement;
    };

    return { type: IDENTITY_TYPE, getId, signIdentity };
  };
}

OrbitDBNostrIdentityProviderFunction.type = IDENTITY_TYPE;

let warned = false;
/** What OrbitDB calls for every Nostr identity it meets. Uses `configureNostrIdentity`'s apps. */
OrbitDBNostrIdentityProviderFunction.verifyIdentity = async (identity) => {
  if (!isNostrIdentityConfigured() && !warned) {
    warned = true;
    console.warn(
      '[orbitdb-identity-provider-nostr] no accepted apps: every Nostr identity is refused. ' +
        'Call configureNostrIdentity({ apps }) at start.'
    );
  }
  return verifyNostrIdentity(identity);
};

/** The seven NIP-01 fields, in NIP-01's order; anything else an extension adds is left out. */
function nip01Fields(event) {
  if (!event || typeof event !== 'object') {
    throw new Error('the Nostr extension returned no event');
  }
  const { id, pubkey, created_at, kind, tags, content, sig } = event;
  return { id, pubkey, created_at, kind, tags, content, sig };
}

class NoAnswer extends Error {}

/**
 * One request to the extension, with an end: Alby never answers on a site it blocks. A refusal is
 * passed on with the extension's own message.
 */
async function ask(call, what, timeoutMs) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(call),
      new Promise((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new NoAnswer(
                `the Nostr extension did not answer ${what} within ${timeoutMs / 1000} s`
              )
            ),
          timeoutMs
        );
      }),
    ]);
  } catch (error) {
    if (error instanceof NoAnswer) throw error;
    throw new Error(
      `the Nostr extension refused ${what}: ${error?.message ?? error}. ` +
        'Some extensions (Alby) refuse every further request until the page is reloaded.',
      { cause: error }
    );
  } finally {
    clearTimeout(timer);
  }
}
