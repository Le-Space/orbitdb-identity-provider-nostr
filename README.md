# orbitdb-identity-provider-nostr

An [OrbitDB](https://github.com/orbitdb/orbitdb) identity provider for Nostr keys held in a
[NIP-07](https://github.com/nostr-protocol/nips/blob/master/07.md) browser extension (Alby, nos2x,
…). The extension signs one statement that lets a browser's own OrbitDB key write on behalf of the
Nostr key, and every peer checks that statement before it accepts an entry.

The sibling of
[`@le-space/orbitdb-identity-provider-webauthn-did`](https://github.com/Le-Space/orbitdb-identity-provider-webauthn-did),
which does the same with a passkey.

**Status:** not published. This first part is the verification every peer runs; the provider that
asks the extension, and detection of an extension, come next.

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

## Verification

```js
import {
  configureNostrIdentity,
  verifyNostrIdentity,
} from '@le-space/orbitdb-identity-provider-nostr';

configureNostrIdentity({ apps: ['pad.le-space.de'] }); // an app: its own host name(s)
configureNostrIdentity({ anyApp: true }); // a relay that keeps databases for several apps

await verifyNostrIdentity(identity); // true or false
```

| Export                                                                   |                                                                                |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `configureNostrIdentity({ apps })` / `({ anyApp: true })`                | Which apps' statements this peer accepts. Nothing verifies until it is called. |
| `verifyNostrIdentity(identity, options?)`                                | `true` if the statement holds. `options` overrides the configured apps.        |
| `checkNostrIdentity(identity, options?)`                                 | The same, with the reason when it does not.                                    |
| `buildStatement({ app, data })`                                          | The unsigned event a provider asks the extension to sign.                      |
| `idFromPubkey`, `pubkeyFromId`, `npubFromId`                             | `did:nostr` ids and their NIP-19 display form.                                 |
| `IDENTITY_TYPE`, `NOSTR_IDENTITY_KIND`, `STATEMENT_VERSION`, `isAppName` |                                                                                |

The kind 26701 is not registered yet and may change before the first release.

## Security

Read [SECURITY.md](SECURITY.md): what a Nostr statement can and cannot promise, and the one
dependency this package takes.

## Development

```sh
pnpm install
pnpm test
pnpm run lint && pnpm run format:check
```

## License

[MIT](LICENSE)
