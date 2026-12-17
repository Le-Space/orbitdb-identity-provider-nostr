/** The identity type OrbitDB stores in `identity.type`. */
export const IDENTITY_TYPE: 'nostr';
/** The kind of the statement the extension signs (ephemeral range; provisional until registered). */
export const NOSTR_IDENTITY_KIND: number;
/** The `v` tag of the statement. */
export const STATEMENT_VERSION: 'orbitdb-nostr-identity:1';

/** The part of NIP-07's `window.nostr` this package uses. */
export interface NostrSigner {
  getPublicKey(): Promise<string>;
  signEvent(event: UnsignedEvent): Promise<SignedEvent>;
}

export interface UnsignedEvent {
  kind: number;
  created_at: number;
  tags: string[][];
  content: string;
}

export interface SignedEvent extends UnsignedEvent {
  id: string;
  pubkey: string;
  sig: string;
}

/** An OrbitDB identity document, as far as this package reads it. */
export interface IdentityDocument {
  id: string;
  publicKey: string;
  signatures: { id: string; publicKey: string };
  type: string;
}

export type AcceptedApps = { apps: string[]; anyApp?: false } | { anyApp: true; apps?: undefined };

export type NostrIdentityCheck =
  { valid: true; app: string; pubkey: string } | { valid: false; reason: string };

/** Reads `window.nostr` (or `target.nostr`) only; never calls it. */
export function detectNostrSigner(options?: {
  timeoutMs?: number;
  intervalMs?: number;
  target?: unknown;
}): Promise<{ available: true; nip44: boolean } | { available: false }>;

export interface NostrIdentityProvider {
  type: 'nostr';
  getId(): Promise<string>;
  signIdentity(data: string): Promise<string>;
}

export interface OrbitDBNostrIdentityProviderFunction {
  (options: {
    /** The NIP-07 signer; `window.nostr` by default. */
    signer?: NostrSigner;
    /** The host name the statement is for, e.g. `pad.le-space.de`. */
    app: string;
    /** How long to wait for each answer from the extension; 120 000 ms by default. */
    timeoutMs?: number;
  }): () => Promise<NostrIdentityProvider>;
  type: 'nostr';
  verifyIdentity(identity: IdentityDocument): Promise<boolean>;
}
export const OrbitDBNostrIdentityProviderFunction: OrbitDBNostrIdentityProviderFunction;

/** Which apps' statements this peer accepts. Nothing verifies until it is called. */
export function configureNostrIdentity(options: AcceptedApps): void;
export function verifyNostrIdentity(
  identity: IdentityDocument,
  options?: AcceptedApps
): Promise<boolean>;
export function checkNostrIdentity(
  identity: IdentityDocument,
  options?: AcceptedApps
): Promise<NostrIdentityCheck>;

export function buildStatement(options: {
  app: string;
  data: string;
  createdAt?: number;
}): UnsignedEvent;
export function isAppName(app: unknown): boolean;

/** `did:nostr:<64 lowercase hex>` */
export function idFromPubkey(pubkey: string): string;
/** The hex key inside a `did:nostr` id, or `null`. */
export function pubkeyFromId(id: unknown): string | null;
/** NIP-19 `npub`, for display only. */
export function npubFromId(id: string): string;
