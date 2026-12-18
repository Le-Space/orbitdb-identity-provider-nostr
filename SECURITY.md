# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

## Review status

No one outside the project has reviewed this package, and it has had no formal audit. Review it
before you rely on it.

What it checks is covered by tests, each refusal with its reason: the BIP-340 test vectors; a
signature the same key made for something else (another kind or content, also relabelled after
signing, a kind-1 note and a NIP-42 authentication event carrying the same data); a statement for
another app, another device key or another Nostr key; and damaged or reshaped statements (a changed
signature or id, extra fields or tags, another format version). Two OrbitDB peers in the test suite
replicate under a Nostr identity and refuse one obtained for another app.

## Reporting a vulnerability

Please do not report security vulnerabilities through public GitHub issues. Report them by email
to security@le-space.de, with the affected version or commit, steps to reproduce, and your
assessment of the impact. We aim to acknowledge reports within 48 hours and to coordinate a fix
before public disclosure.

## What a verified identity means

A verified identity means: the Nostr key named in `identity.id` signed this package's statement,
for exactly this device key (`identity.publicKey`), naming an app this peer accepts. OrbitDB checks
the device key's own signature of the id (`signatures.id`) before it asks the provider, and checks
every entry's signature against the device key.

The verifier trusts nothing in the event it is given. It rebuilds the statement from the identity
document, computes its NIP-01 id from that, and checks the BIP-340 signature over that id.

### A signature made for something else

A NIP-07 extension signs only NIP-01 events, and an event's id covers its kind, tags and content.
A note, a reaction, or a NIP-42 or NIP-98 authentication event signed by the same key has another
kind or content, so its id differs and it cannot pass. The extension never signs bare bytes.

### The same statement, obtained by another site

A passkey works only on its own site. A Nostr key is the same on every site, and a NIP-07 signature
carries no origin. So any site the person lets sign can ask for an app's statement for a device key
that site holds, and then write as that person in the app. Two things narrow this; neither removes
it:

- The `app` tag. Each app accepts only its own host name(s), so a statement a site obtained for
  itself does not work elsewhere.
- The readable sentence. The extension's window shows the requesting site, the kind and the
  sentence, which names the app; a site asking for another app's statement shows as itself.

A site the person told the extension to trust fully (Alby's "I fully trust it", nos2x's "authorize
forever") gets the statement without a window. That is the person's grant to that site, and it
means: that site can write as you in the app.

### No expiry, no revocation

Entries are verified again whenever a peer syncs them, years later, so a statement cannot expire
without freezing every log its author wrote in. Nostr has no revocation; neither does the passkey
provider.

## Dependencies

The only runtime dependency is [`@noble/curves`](https://github.com/paulmillr/noble-curves), for
BIP-340 Schnorr verification: WebCrypto has no secp256k1. It is declared with the range
`@libp2p/crypto` uses, so an OrbitDB app resolves it to the copy it already has, and it is imported
in one module (`src/schnorr.js`), for verification only. Everything else (SHA-256 for event ids)
uses WebCrypto.

The `./testing` export (`src/testing.js`) signs with the same library, for tests. Nothing else in
the package imports it, and a test checks that the main entry point's browser bundle does not
contain it.

## For apps

- Keep the device key in memory (an OrbitDB `KeyStore` on `MemoryStorage`). A key on disk writes
  as the person without asking.
- Accept only your own host name(s) in `configureNostrIdentity`. A relay accepts any app: it only
  decides what to keep, and every app checks again.
- Do not load libraries that put a `window.nostr` of their own into the page (nostr-login,
  window.nostr.js): `detectNostrSigner` and the provider would talk to them.
