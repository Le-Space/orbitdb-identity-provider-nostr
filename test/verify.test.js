import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { NOSTR_IDENTITY_KIND } from '../src/constants.js';
import { getEventHash } from '../src/event.js';
import { buildStatement } from '../src/statement.js';
import { checkNostrIdentity, verifyNostrIdentity } from '../src/verify.js';
import { APP, ONLY_PAD, deviceKey, makeIdentity, softwareSigner } from './helpers.js';

async function refused(identity, reason, options = ONLY_PAD) {
  assert.deepEqual(await checkNostrIdentity(identity, options), { valid: false, reason });
  assert.equal(await verifyNostrIdentity(identity, options), false);
}

test('the statement for this device key, in an accepted app, verifies', async () => {
  const { identity, signer } = await makeIdentity();
  assert.deepEqual(await checkNostrIdentity(identity, ONLY_PAD), {
    valid: true,
    app: APP,
    pubkey: signer.pubkey,
  });
  assert.equal(await verifyNostrIdentity(identity, ONLY_PAD), true);
});

describe('a signature the same key made for something else does not pass', () => {
  test('another kind', async () => {
    const { identity } = await makeIdentity({
      template: (data) => ({ ...buildStatement({ app: APP, data }), kind: 1 }),
    });
    await refused(identity, `statement is not kind ${NOSTR_IDENTITY_KIND}`);
  });

  test('another kind, relabelled as ours after signing', async () => {
    const { identity } = await makeIdentity({
      template: (data) => ({ ...buildStatement({ app: APP, data }), kind: 1 }),
      edit: (event) => ({ ...event, kind: NOSTR_IDENTITY_KIND }),
    });
    await refused(identity, 'event id does not match the statement');
  });

  test('other content', async () => {
    const { identity } = await makeIdentity({
      template: (data) => ({ ...buildStatement({ app: APP, data }), content: 'Hello.' }),
    });
    await refused(identity, 'statement content is not the expected sentence');
  });

  test('other content, replaced by ours after signing', async () => {
    const { identity } = await makeIdentity({
      template: (data) => ({ ...buildStatement({ app: APP, data }), content: 'Hello.' }),
      edit: (event) => ({ ...event, content: `Let this browser write as me in ${APP}.` }),
    });
    await refused(identity, 'event id does not match the statement');
  });

  test('a kind-1 note carrying the same data', async () => {
    const { identity } = await makeIdentity({
      template: (data) => ({ kind: 1, created_at: 1797500000, tags: [], content: data }),
    });
    await refused(identity, `statement is not kind ${NOSTR_IDENTITY_KIND}`);
  });

  test('a NIP-42 auth event whose challenge is the data', async () => {
    const { identity } = await makeIdentity({
      template: (data) => ({
        kind: 22242,
        created_at: 1797500000,
        tags: [
          ['relay', 'wss://relay.example'],
          ['challenge', data],
        ],
        content: '',
      }),
    });
    await refused(identity, `statement is not kind ${NOSTR_IDENTITY_KIND}`);
  });
});

describe('a statement made for something else does not pass', () => {
  test('another app', async () => {
    const { identity } = await makeIdentity({ app: 'other.example' });
    await refused(identity, 'statement is for other.example, which is not accepted here');
  });

  test('another app passes where any app is accepted (the relay)', async () => {
    const { identity } = await makeIdentity({ app: 'other.example' });
    assert.equal(await verifyNostrIdentity(identity, { anyApp: true }), true);
  });

  test('another device key', async () => {
    const { identity: forOther } = await makeIdentity();
    const mine = deviceKey();
    const idSignature = mine.signId(forOther.id);
    // The attacker's own device key, presented with a statement made for someone else's.
    const identity = {
      ...forOther,
      publicKey: mine.publicKey,
      signatures: { ...forOther.signatures, id: idSignature },
    };
    await refused(identity, 'statement is for another device key');
  });

  test('another Nostr key than the id names', async () => {
    const victim = softwareSigner();
    const { identity } = await makeIdentity({ idPubkey: victim.pubkey });
    await refused(identity, 'statement is signed by another key than the id names');
  });

  test('another Nostr key, with the event dressed as the named one', async () => {
    const victim = softwareSigner();
    const { identity } = await makeIdentity({
      idPubkey: victim.pubkey,
      edit: async (event) => {
        const dressed = { ...event, pubkey: victim.pubkey };
        dressed.id = await getEventHash(dressed);
        return dressed;
      },
    });
    await refused(identity, 'signature is not valid');
  });
});

describe('a damaged or reshaped statement does not pass', () => {
  test('a changed signature', async () => {
    const { identity } = await makeIdentity({
      edit: (event) => ({ ...event, sig: (event.sig[0] === '0' ? '1' : '0') + event.sig.slice(1) }),
    });
    await refused(identity, 'signature is not valid');
  });

  test('a changed id field', async () => {
    const { identity } = await makeIdentity({
      edit: (event) => ({ ...event, id: '0'.repeat(64) }),
    });
    await refused(identity, 'event id does not match the statement');
  });

  test('a field NIP-01 does not have', async () => {
    const { identity } = await makeIdentity({ edit: (event) => ({ ...event, extra: 1 }) });
    await refused(identity, 'statement has other fields than a NIP-01 event');
  });

  test('a tag more than the statement has', async () => {
    const { identity } = await makeIdentity({
      template: (data) => {
        const statement = buildStatement({ app: APP, data });
        return { ...statement, tags: [...statement.tags, ['client', 'x']] };
      },
    });
    await refused(identity, 'statement tags are not the expected ones');
  });

  test('another format version', async () => {
    const { identity } = await makeIdentity({
      template: (data) => {
        const statement = buildStatement({ app: APP, data });
        return { ...statement, tags: [statement.tags[0], statement.tags[1], ['v', 'other:2']] };
      },
    });
    await refused(identity, 'statement tags are not the expected ones');
  });

  test('created_at that is not unix seconds', async () => {
    const { identity } = await makeIdentity({
      template: (data) => ({ ...buildStatement({ app: APP, data }), created_at: '1797500000' }),
    });
    await refused(identity, 'created_at is not unix seconds');
  });

  test('an id in uppercase', async () => {
    const { identity } = await makeIdentity();
    await refused(
      { ...identity, id: identity.id.toUpperCase().replace('DID:NOSTR:', 'did:nostr:') },
      'id is not did:nostr:<64 lowercase hex>'
    );
  });

  test('another identity type', async () => {
    const { identity } = await makeIdentity();
    await refused({ ...identity, type: 'webauthn' }, 'type is not "nostr"');
  });

  test('a statement that is not JSON, or too long', async () => {
    const { identity } = await makeIdentity();
    const withStatement = (publicKey) => ({
      ...identity,
      signatures: { ...identity.signatures, publicKey },
    });
    await refused(withStatement('not json'), 'statement is not JSON');
    await refused(withStatement('[]'), 'statement is not an event');
    await refused(withStatement(' '.repeat(5000)), 'statement is missing or too long');
    await refused(withStatement(undefined), 'statement is missing or too long');
  });

  test('not an identity at all', async () => {
    await refused(null, 'not an identity document');
  });
});
