// Its own file: node --test runs each file in its own process, so the module-wide setting starts
// out unset here.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkNostrIdentity, configureNostrIdentity } from '../src/verify.js';
import { APP, makeIdentity } from './helpers.js';

test('nothing verifies until the accepted apps are set', async () => {
  const { identity } = await makeIdentity();
  assert.deepEqual(await checkNostrIdentity(identity), {
    valid: false,
    reason: 'no accepted apps: call configureNostrIdentity({ apps }) or ({ anyApp: true })',
  });

  configureNostrIdentity({ apps: [APP] });
  assert.equal((await checkNostrIdentity(identity)).valid, true);

  const { identity: elsewhere } = await makeIdentity({ app: 'other.example' });
  assert.equal((await checkNostrIdentity(elsewhere)).valid, false);
  configureNostrIdentity({ anyApp: true });
  assert.equal((await checkNostrIdentity(elsewhere)).valid, true);
});

test('a setting that could not mean anything is refused', () => {
  for (const options of [
    undefined,
    {},
    { apps: [] },
    { apps: ['Pad.le-space.de'] },
    { apps: ['https://pad.le-space.de'] },
    { apps: [APP], anyApp: true },
  ]) {
    assert.throws(() => configureNostrIdentity(options), TypeError, JSON.stringify(options));
  }
});
