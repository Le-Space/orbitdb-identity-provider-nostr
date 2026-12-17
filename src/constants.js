/** The identity type OrbitDB stores in `identity.type` and looks a provider up by. */
export const IDENTITY_TYPE = 'nostr';

/**
 * The kind of the statement the extension signs. Ephemeral range (20000–29999), so a relay that
 * receives one by mistake does not keep it. Not yet registered in nostr-protocol/registry-of-kinds;
 * it can change until the first release.
 */
export const NOSTR_IDENTITY_KIND = 26701;

/** The `v` tag of the statement: the format the verifier rebuilds. */
export const STATEMENT_VERSION = 'orbitdb-nostr-identity:1';

/** An identity document carries the signed statement as JSON; anything longer is refused unread. */
export const MAX_STATEMENT_LENGTH = 4096;
