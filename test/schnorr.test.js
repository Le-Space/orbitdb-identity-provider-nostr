import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { verifySchnorr } from '../src/schnorr.js';

// https://github.com/bitcoin/bips/blob/master/bip-0340/test-vectors.csv (BSD-2-Clause)
const rows = readFileSync(new URL('./fixtures/bip340-test-vectors.csv', import.meta.url), 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((line) => line.split(','));

test('the BIP-340 test vectors verify as the BIP says', () => {
  assert.equal(rows.length, 19);
  for (const [index, , publicKey, , message, signature, result, comment] of rows) {
    assert.equal(
      verifySchnorr(signature.toLowerCase(), message.toLowerCase(), publicKey.toLowerCase()),
      result === 'TRUE',
      `vector ${index}${comment ? `: ${comment}` : ''}`
    );
  }
});

test('uppercase or malformed hex is refused, never thrown', () => {
  const [, , publicKey, , message, signature] = rows[0];
  assert.equal(verifySchnorr(signature, message, publicKey), false);
  assert.equal(verifySchnorr('zz', message.toLowerCase(), publicKey.toLowerCase()), false);
  assert.equal(verifySchnorr(undefined, undefined, undefined), false);
});
