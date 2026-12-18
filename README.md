# orbitdb-identity-provider-nostr

⚠️ **Security**: Experimental release. No formal audit. Use only after your own review.

An [OrbitDB](https://github.com/orbitdb/orbitdb) identity provider for Nostr keys held in a
[NIP-07](https://github.com/nostr-protocol/nips/blob/master/07.md) browser extension (Alby, nos2x,
…). The extension signs one statement that lets a browser's own OrbitDB key write on behalf of the
Nostr key, and every peer checks that statement before it accepts an entry.

The sibling of
[`@le-space/orbitdb-identity-provider-webauthn-did`](https://github.com/Le-Space/orbitdb-identity-provider-webauthn-did),
which does the same with a passkey.

```sh
npm install @le-space/orbitdb-identity-provider-nostr
```

## How it works

OrbitDB gives each browser a secp256k1 key of its own and asks the provider to vouch for it. The
provider asks the extension to sign this event, once per session:

```js
{
  kind: 26701,                       // ephemeral: a relay that gets one does not keep it
  created_at: 1797500000,
  tags: [
    ['app', 'pad.le-space.de'],      // the app it is valid in
    ['data', publicKey + signatures.id],  // the browser's key and its signature of the id
    ['v', 'orbitdb-nostr-identity:1'],
  ],
  content: 'Let this browser write as me in pad.le-space.de.',
}
```

The identity's id is [`did:nostr:<hex>`](https://nostrcg.github.io/did-nostr/), the x-only public
key in lowercase hex; show it to people as an `npub`. A verifier rebuilds the event from the
identity document, recomputes its NIP-01 id and checks the BIP-340 signature against the key in the
id. It accepts only the apps it is told to: a statement that another site obtained for itself does
not let that site write here.

## Use

```js
import {
  Identities,
  KeyStore,
  MemoryStorage,
  createOrbitDB,
  useIdentityProvider,
} from '@orbitdb/core';
import {
  OrbitDBNostrIdentityProviderFunction as NostrProvider,
  configureNostrIdentity,
  detectNostrSigner,
} from '@le-space/orbitdb-identity-provider-nostr';

// On every peer, at start, before any database opens.
useIdentityProvider(NostrProvider);
configureNostrIdentity({ apps: ['pad.le-space.de'] }); // a relay: ({ anyApp: true })

// On load: reads window.nostr, asks nothing.
const { available } = await detectNostrSigner(); // { available: true, nip44 } or { available: false }

// Behind a click: the extension asks for the public key, then for the statement.
const identities = await Identities({
  ipfs,
  keystore: await KeyStore({ storage: await MemoryStorage() }),
});
const orbitdb = await createOrbitDB({
  ipfs,
  identities,
  identity: { provider: NostrProvider({ app: 'pad.le-space.de' }) },
});
```

- **Every peer that meets a Nostr identity must register the provider**, relays included. OrbitDB
  throws on an identity type nobody registered, and a database written under one stops syncing
  there.
- **Keep the device key in memory**, as above. A key on disk would write as the person without
  asking. Each session then asks for one statement, or none once the person tells the extension
  not to ask again for kind 26701 on this site.
- `createIdentity` fails with a message a person can act on when the extension refuses, does not
  answer within `timeoutMs` (120 s; Alby never answers on a site it blocks), signs with another
  account than it named, or changes the statement. The provider checks its own statement before
  returning it, with the same check every peer runs.

| Export                                                                   |                                                                                                               |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `OrbitDBNostrIdentityProviderFunction({ app, signer?, timeoutMs? })`     | The provider; `.type` and `.verifyIdentity` for `useIdentityProvider`. `signer` is `window.nostr` by default. |
| `detectNostrSigner({ timeoutMs?, intervalMs? })`                         | Whether an extension is there. Never calls it.                                                                |
| `configureNostrIdentity({ apps })` / `({ anyApp: true })`                | Which apps' statements this peer accepts. Nothing verifies until it is called.                                |
| `verifyNostrIdentity(identity, options?)`                                | `true` if the statement holds. `options` overrides the configured apps.                                       |
| `checkNostrIdentity(identity, options?)`                                 | The same, with the reason when it does not.                                                                   |
| `buildStatement({ app, data })`                                          | The unsigned event the provider asks the extension to sign.                                                   |
| `idFromPubkey`, `pubkeyFromId`, `npubFromId`                             | `did:nostr` ids and their NIP-19 display form.                                                                |
| `IDENTITY_TYPE`, `NOSTR_IDENTITY_KIND`, `STATEMENT_VERSION`, `isAppName` |                                                                                                               |

For tests, `@le-space/orbitdb-identity-provider-nostr/testing` exports `createSoftwareSigner()`, a
NIP-07 signer in software that approves every request.

The statement's kind, 26701, and its format are fixed since 0.1.0: entries are verified again
whenever a peer syncs them, so every identity signed with them has to keep verifying.

## Security

Read [SECURITY.md](SECURITY.md): what a Nostr statement can and cannot promise, and the one
dependency this package takes.

## Development

```sh
pnpm install
pnpm test
pnpm run lint && pnpm run format:check && pnpm run typecheck
```

## License

[MIT](LICENSE)
