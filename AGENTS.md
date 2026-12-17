# Agent guidance

- Issues, pull requests, commits and code comments are in English.
- `src/verify.js` is the one place that decides whether a Nostr key vouches for a device key.
  Every change there needs a test that a forgery still fails, with the reason it fails for.
- **The statement format is permanent.** Entries are verified again whenever a peer syncs them,
  so an identity signed today must verify forever. Changing the sentence, the tags or the kind
  means a new `v` tag, and the verifier keeps accepting every earlier version.
- `src/schnorr.js` is the only module that imports `@noble/curves`. Keep the dependency's range
  equal to the one `@libp2p/crypto` declares. Everything else uses WebCrypto.
- Tests use `node:test` and sign with the same `@noble/curves`; add no other dependency for them.
