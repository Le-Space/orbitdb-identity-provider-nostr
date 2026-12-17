import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { OrbitDBNostrIdentityProviderFunction as NostrProvider } from '../src/provider.js';
import { createSoftwareSigner } from '../src/testing.js';
import { checkNostrIdentity } from '../src/verify.js';
import { APP, ONLY_PAD, deviceKey } from './helpers.js';

// What OrbitDB's createIdentity does with a provider, without OrbitDB.
async function createIdentity(signer, options = {}) {
  const provider = await NostrProvider({ signer, app: APP, ...options })();
  const id = await provider.getId();
  const device = deviceKey();
  const idSignature = device.signId(id);
  const statement = await provider.signIdentity(device.publicKey + idSignature);
  return {
    id,
    publicKey: device.publicKey,
    signatures: { id: idSignature, publicKey: statement },
    type: provider.type,
  };
}

test('the provider registers as type nostr, with a static verifyIdentity', () => {
  assert.equal(NostrProvider.type, 'nostr');
  assert.equal(typeof NostrProvider.verifyIdentity, 'function');
});

test('an identity it creates verifies', async () => {
  const signer = createSoftwareSigner();
  const identity = await createIdentity(signer);
  assert.equal(identity.id, `did:nostr:${signer.pubkey}`);
  assert.equal(identity.type, 'nostr');
  assert.equal((await checkNostrIdentity(identity, ONLY_PAD)).valid, true);
});

test('it asks getPublicKey once and signEvent once', async () => {
  const signer = createSoftwareSigner();
  const calls = [];
  const counting = {
    getPublicKey: () => (calls.push('getPublicKey'), signer.getPublicKey()),
    signEvent: (event) => (calls.push('signEvent'), signer.signEvent(event)),
  };
  await createIdentity(counting);
  assert.deepEqual(calls, ['getPublicKey', 'signEvent']);
});

test('fields an extension adds are left out of the statement', async () => {
  const signer = createSoftwareSigner();
  const identity = await createIdentity({
    getPublicKey: () => signer.getPublicKey(),
    signEvent: async (event) => ({ ...(await signer.signEvent(event)), relays: [] }),
  });
  assert.deepEqual(Object.keys(JSON.parse(identity.signatures.publicKey)), [
    'id',
    'pubkey',
    'created_at',
    'kind',
    'tags',
    'content',
    'sig',
  ]);
  assert.equal((await checkNostrIdentity(identity, ONLY_PAD)).valid, true);
});

describe('it fails at once, with a reason a person can act on', () => {
  test('when the extension changes the statement', async () => {
    const signer = createSoftwareSigner();
    const changing = {
      getPublicKey: () => signer.getPublicKey(),
      signEvent: (event) => signer.signEvent({ ...event, tags: [...event.tags, ['client', 'x']] }),
    };
    await assert.rejects(createIdentity(changing), {
      message:
        'the Nostr extension changed the statement: statement tags are not the expected ones',
    });
  });

  test('when it signs with another account than it named', async () => {
    const named = createSoftwareSigner();
    const other = createSoftwareSigner();
    const switched = {
      getPublicKey: () => named.getPublicKey(),
      signEvent: (event) => other.signEvent(event),
    };
    await assert.rejects(createIdentity(switched), {
      message:
        'the Nostr extension signed with another key than it named (was the account switched?)',
    });
  });

  test('when the person refuses', async () => {
    const signer = createSoftwareSigner();
    const refusing = {
      getPublicKey: () => signer.getPublicKey(),
      signEvent: async () => {
        throw new Error('User rejected');
      },
    };
    await assert.rejects(createIdentity(refusing), (error) => {
      assert.match(error.message, /^the Nostr extension refused signEvent: User rejected\. /);
      assert.equal(error.cause.message, 'User rejected');
      return true;
    });
  });

  test('when the extension never answers', async () => {
    const silent = { getPublicKey: () => new Promise(() => {}), signEvent() {} };
    await assert.rejects(createIdentity(silent, { timeoutMs: 50 }), {
      message: 'the Nostr extension did not answer getPublicKey within 0.05 s',
    });
  });

  test('when the public key is not hex', async () => {
    const npub = { getPublicKey: async () => 'npub1xyz', signEvent() {} };
    await assert.rejects(createIdentity(npub), {
      message: 'the Nostr extension returned no usable public key',
    });
  });

  test('when there is no signer or no valid app', () => {
    assert.equal(globalThis.nostr, undefined);
    assert.throws(() => NostrProvider({ app: APP }), /no Nostr signer/);
    assert.throws(() => NostrProvider({ signer: createSoftwareSigner(), app: 'Pad' }), TypeError);
  });

  test('when signIdentity comes before getId', async () => {
    const provider = await NostrProvider({ signer: createSoftwareSigner(), app: APP })();
    await assert.rejects(provider.signIdentity('02ab'), {
      message: 'getId has to run before signIdentity',
    });
  });
});
