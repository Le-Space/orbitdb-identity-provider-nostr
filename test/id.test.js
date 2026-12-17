import assert from 'node:assert/strict';
import { test } from 'node:test';
import { idFromPubkey, npubFromId, pubkeyFromId } from '../src/id.js';

const PUBKEY = '7e7e9c42a91bfef19fa929e5fda1b72e0ebc1a4c1141673e2794234d86addf4e';

test('an id is did:nostr and the lowercase hex key', () => {
  assert.equal(idFromPubkey(PUBKEY), `did:nostr:${PUBKEY}`);
  assert.equal(pubkeyFromId(`did:nostr:${PUBKEY}`), PUBKEY);
});

test('every other spelling is refused, so one key has one id', () => {
  assert.throws(() => idFromPubkey(PUBKEY.toUpperCase()), TypeError);
  assert.throws(() => idFromPubkey(PUBKEY.slice(2)), TypeError);
  for (const id of [
    `did:nostr:${PUBKEY.toUpperCase()}`,
    `did:nostr:${PUBKEY}0`,
    `did:nostr:${PUBKEY.slice(2)}`,
    `DID:nostr:${PUBKEY}`,
    `did:key:${PUBKEY}`,
    PUBKEY,
    'npub10elfcs4fr0l0r8af98jlmgdh9c8tcxjvz9qkw038js35mp4dma8qzvjptg',
    undefined,
  ]) {
    assert.equal(pubkeyFromId(id), null, String(id));
  }
});

test('npub matches the NIP-19 and did:nostr examples', () => {
  // NIP-19
  assert.equal(
    npubFromId(`did:nostr:${PUBKEY}`),
    'npub10elfcs4fr0l0r8af98jlmgdh9c8tcxjvz9qkw038js35mp4dma8qzvjptg'
  );
  assert.equal(
    npubFromId('did:nostr:3bf0c63fcb93463407af97a5e5ee64fa883d107ef9e558472c4eb9aaaefa459d'),
    'npub180cvv07tjdrrgpa0j7j7tmnyl2yr6yr7l8j4s3evf6u64th6gkwsyjh6w6'
  );
  // did:nostr specification
  assert.equal(
    npubFromId('did:nostr:124c0fa99407182ece5a24fad9b7f6674902fc422843d3128d38a0afbee0fdd2'),
    'npub1zfxql2v5quvzanj6ynadndlkvays9lzz9ppaxy5d8zs2l0hqlhfq8fdyst'
  );
  assert.throws(() => npubFromId('did:key:z6Mk'), TypeError);
});
