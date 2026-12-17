// What a browser app gets: the main entry point must bundle for the browser with nothing from
// Node, and must not carry the software signer of ./testing.
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('the main entry point bundles for the browser, without ./testing', async () => {
  const result = await build({
    entryPoints: [fileURLToPath(new URL('../src/index.js', import.meta.url))],
    bundle: true,
    platform: 'browser',
    format: 'esm',
    write: false,
    metafile: true,
    minify: true,
    logLevel: 'silent',
  });
  const inputs = Object.keys(result.metafile.inputs);
  assert.ok(inputs.some((input) => input.endsWith('src/provider.js')));
  assert.equal(inputs.filter((input) => input.endsWith('src/testing.js')).length, 0);
  assert.equal(inputs.filter((input) => input.startsWith('node:')).length, 0);
});
