import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { getEventHash, serializeEvent } from '../src/event.js';

const event = {
  pubkey: 'a'.repeat(64),
  created_at: 1797500000,
  kind: 26701,
  tags: [
    ['app', 'pad.le-space.de'],
    ['data', '02ab'],
    ['v', 'orbitdb-nostr-identity:1'],
  ],
  content: 'Let this browser write as me in pad.le-space.de.',
};

// Written out by hand from NIP-01, not produced by the code under test.
const serialised =
  '[0,"' +
  'a'.repeat(64) +
  '",1797500000,26701,[["app","pad.le-space.de"],["data","02ab"],["v","orbitdb-nostr-identity:1"]],' +
  '"Let this browser write as me in pad.le-space.de."]';

test('events serialise as NIP-01 prescribes', () => {
  assert.equal(serializeEvent(event), serialised);
});

test('the event id is SHA-256 of the serialisation, in lowercase hex', async () => {
  assert.equal(await getEventHash(event), createHash('sha256').update(serialised).digest('hex'));
});
