/** The identity type OrbitDB stores in `identity.type` and looks a provider up by. */
export const IDENTITY_TYPE = 'nostr';

/**
 * The kind of the statement the extension signs. Ephemeral range (20000–29999), so a relay that
 * receives one by mistake does not keep it. Fixed since 0.1.0: identities signed with it have to
 * verify for as long as their entries are synced.
 */
export const NOSTR_IDENTITY_KIND = 26701;

/** The `v` tag of the statement: the format the verifier rebuilds. */
export const STATEMENT_VERSION = 'orbitdb-nostr-identity:1';

/** An identity document carries the signed statement as JSON; anything longer is refused unread. */
export const MAX_STATEMENT_LENGTH = 4096;
