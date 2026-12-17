import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NOSTR_IDENTITY_KIND, STATEMENT_VERSION } from '../src/constants.js';
import { buildStatement, isAppName } from '../src/statement.js';

test('the statement carries the data in a tag and one readable sentence', () => {
  assert.deepEqual(buildStatement({ app: 'pad.le-space.de', data: '02ab', createdAt: 1 }), {
    kind: NOSTR_IDENTITY_KIND,
    created_at: 1,
    tags: [
      ['app', 'pad.le-space.de'],
      ['data', '02ab'],
      ['v', STATEMENT_VERSION],
    ],
    content: 'Let this browser write as me in pad.le-space.de.',
  });
});

test('an app is a lowercase host name, with an optional port', () => {
  for (const app of ['pad.le-space.de', 'localhost', 'localhost:5173', '127.0.0.1:47391']) {
    assert.equal(isAppName(app), true, app);
  }
  for (const app of [
    'Pad.le-space.de',
    'https://pad.le-space.de',
    'pad.le-space.de/',
    'pad..le-space.de',
    '-pad.le-space.de',
    'pad.le-space.de.\nLet me',
    'a b',
    '',
    undefined,
  ]) {
    assert.equal(isAppName(app), false, String(app));
  }
});

test('buildStatement refuses what would not survive the round trip', () => {
  assert.throws(() => buildStatement({ app: 'Pad', data: '02ab' }), TypeError);
  assert.throws(() => buildStatement({ app: 'pad.le-space.de', data: '02AB' }), TypeError);
  assert.throws(() => buildStatement({ app: 'pad.le-space.de', data: '' }), TypeError);
  assert.throws(
    () => buildStatement({ app: 'pad.le-space.de', data: '02ab', createdAt: 1.5 }),
    TypeError
  );
});
