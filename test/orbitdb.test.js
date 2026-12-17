// Two OrbitDB peers in one process, connected over WebSockets on 127.0.0.1, as in OrbitDB's own
// tests. Alice writes under a Nostr identity; Bob only reads, with OrbitDB's default identity.
import {
  IPFSAccessController,
  Identities,
  KeyStore,
  MemoryStorage,
  createOrbitDB,
  useIdentityProvider,
} from '@orbitdb/core';
import { withBitswap } from '@helia/bitswap';
import { withLibp2pLight } from '@helia/libp2p';
import * as dagCbor from '@ipld/dag-cbor';
import { gossipsub } from '@libp2p/gossipsub';
import { identify } from '@libp2p/identify';
import { noise } from '@libp2p/noise';
import { webSockets } from '@libp2p/websockets';
import { yamux } from '@libp2p/yamux';
import { MemoryBlockstore } from 'blockstore-core';
import { createHeliaLight } from 'helia';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { OrbitDBNostrIdentityProviderFunction as NostrProvider } from '../src/provider.js';
import { createSoftwareSigner } from '../src/testing.js';
import { checkNostrIdentity, configureNostrIdentity } from '../src/verify.js';
import { APP } from './helpers.js';

const createHelia = () =>
  withBitswap(
    withLibp2pLight(createHeliaLight({ blockstore: new MemoryBlockstore(), codecs: [dagCbor] }), {
      addresses: { listen: ['/ip4/127.0.0.1/tcp/0/ws'] },
      transports: [webSockets()],
      connectionEncrypters: [noise()],
      streamMuxers: [yamux()],
      connectionGater: { denyDialMultiaddr: () => false },
      services: { identify: identify(), pubsub: gossipsub({ allowPublishToZeroTopicPeers: true }) },
    })
  ).start();

async function waitFor(check, { timeoutMs = 30_000, what }) {
  const started = Date.now();
  while (!(await check())) {
    if (Date.now() - started > timeoutMs) assert.fail(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

// The device key lives in memory only, as the provider's README recommends.
const memoryIdentities = async (ipfs) =>
  Identities({ ipfs, keystore: await KeyStore({ storage: await MemoryStorage() }) });

let directory, aliceIpfs, bobIpfs, alice, bob;
const alicesKey = createSoftwareSigner();

before(async () => {
  useIdentityProvider(NostrProvider);
  configureNostrIdentity({ apps: [APP] });

  directory = await mkdtemp(join(tmpdir(), 'orbitdb-nostr-'));
  [aliceIpfs, bobIpfs] = await Promise.all([createHelia(), createHelia()]);
  await bobIpfs.libp2p.peerStore.save(aliceIpfs.libp2p.peerId, {
    multiaddrs: aliceIpfs.libp2p.getMultiaddrs(),
  });
  await bobIpfs.libp2p.dial(aliceIpfs.libp2p.peerId);

  alice = await createOrbitDB({
    ipfs: aliceIpfs,
    identities: await memoryIdentities(aliceIpfs),
    identity: { provider: NostrProvider({ signer: alicesKey, app: APP }) },
    directory: join(directory, 'alice'),
  });
  bob = await createOrbitDB({ ipfs: bobIpfs, id: 'bob', directory: join(directory, 'bob') });
});

after(async () => {
  await alice?.stop();
  await bob?.stop();
  await aliceIpfs?.stop();
  await bobIpfs?.stop();
  if (directory) await rm(directory, { recursive: true, force: true });
});

test(
  'a log written under a Nostr identity replicates to a peer that knows nostr',
  { timeout: 60_000 },
  async () => {
    assert.equal(alice.identity.id, `did:nostr:${alicesKey.pubkey}`);
    assert.equal(alice.identity.type, 'nostr');

    const written = await alice.open('nostr-identity-test', {
      type: 'events',
      AccessController: IPFSAccessController({ write: [alice.identity.id] }),
    });
    await written.add('before Bob opened it');

    const read = await bob.open(written.address);
    await written.add('after Bob opened it');

    await waitFor(async () => (await read.all()).length === 2, {
      what: "Alice's two entries at Bob",
    });
    assert.deepEqual((await read.all()).map((entry) => entry.value).sort(), [
      'after Bob opened it',
      'before Bob opened it',
    ]);

    // Bob resolved Alice's identity document and checked her statement himself.
    for await (const entry of read.log.iterator()) {
      const identity = await bob.identities.getIdentity(entry.identity);
      assert.equal(identity.id, alice.identity.id);
      assert.equal(await bob.identities.verifyIdentity(identity), true);
    }
  }
);

test('a writer whose statement is for another app is refused', { timeout: 30_000 }, async () => {
  const mallory = await createOrbitDB({
    ipfs: aliceIpfs,
    identities: await memoryIdentities(aliceIpfs),
    identity: {
      provider: NostrProvider({ signer: createSoftwareSigner(), app: 'other.example' }),
    },
    directory: join(directory, 'mallory'),
  });
  try {
    // The statement is genuine, but for another app: this peer accepts only pad's.
    assert.deepEqual(await checkNostrIdentity(mallory.identity), {
      valid: false,
      reason: 'statement is for other.example, which is not accepted here',
    });
    assert.equal(
      await checkNostrIdentity(mallory.identity, { anyApp: true }).then((r) => r.valid),
      true
    );
    assert.equal(await bob.identities.verifyIdentity(mallory.identity), false);

    const anyone = await mallory.open('open-to-anyone', {
      type: 'events',
      AccessController: IPFSAccessController({ write: ['*'] }),
    });
    await assert.rejects(anyone.add('hello'), /is not allowed to write to the log/);
  } finally {
    await mallory.stop();
  }
});
