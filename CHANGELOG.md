# Changelog

## 0.1.1

### Documentation

- The README says up front that this is an experimental release with no formal audit, and
  SECURITY.md says that no one outside the project has reviewed it, and what the tests cover.

## 0.1.0

The first release. The statement format (kind 26701, version `orbitdb-nostr-identity:1`) is
fixed from here on: identities signed with it verify in every later version.

### Added

- Verification of Nostr identities: `configureNostrIdentity`, `verifyNostrIdentity`,
  `checkNostrIdentity`, the statement format (`buildStatement`, kind 26701, version
  `orbitdb-nostr-identity:1`) and `did:nostr` ids with their `npub` display form.
- `OrbitDBNostrIdentityProviderFunction`: the OrbitDB identity provider. It asks a NIP-07
  extension for the public key and one signed statement, checks the statement before returning
  it, and fails with a clear message on a refusal, no answer, a switched account or a changed
  statement.
- `detectNostrSigner`: whether an extension is in the page, without asking it anything.
- `./testing`: `createSoftwareSigner`, a NIP-07 signer in software for tests.
- Type declarations.
