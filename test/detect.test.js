import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectNostrSigner } from '../src/detect.js';

// A window.nostr whose every function fails the test if it is called: detection must not ask.
function untouchable({ nip44 = false } = {}) {
  const fail = (name) => () => assert.fail(`detection called ${name}`);
  return {
    getPublicKey: fail('getPublicKey'),
    signEvent: fail('signEvent'),
    ...(nip44 ? { nip44: { encrypt: fail('nip44.encrypt'), decrypt: fail('nip44.decrypt') } } : {}),
  };
}

test('a signer already in the page is found at once, without being called', async () => {
  const started = Date.now();
  assert.deepEqual(await detectNostrSigner({ target: { nostr: untouchable() } }), {
    available: true,
    nip44: false,
  });
  assert.ok(Date.now() - started < 50);
});

test('nip44 is reported when the signer has it', async () => {
  assert.deepEqual(await detectNostrSigner({ target: { nostr: untouchable({ nip44: true }) } }), {
    available: true,
    nip44: true,
  });
});

test('a signer injected late is still found', async () => {
  const target = {};
  setTimeout(() => (target.nostr = untouchable()), 250);
  assert.equal((await detectNostrSigner({ target })).available, true);
});

test('no signer: not available, after the timeout', async () => {
  const started = Date.now();
  assert.deepEqual(await detectNostrSigner({ target: {}, timeoutMs: 200, intervalMs: 50 }), {
    available: false,
  });
  assert.ok(Date.now() - started >= 200);
});

test('an object without both functions is not a signer', async () => {
  const target = { nostr: { getPublicKey() {} } };
  assert.deepEqual(await detectNostrSigner({ target, timeoutMs: 0 }), { available: false });
});
