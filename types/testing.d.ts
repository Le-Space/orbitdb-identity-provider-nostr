import type { NostrSigner } from './index.js';

/** For tests only: a NIP-07 signer in software that approves every request. */
export function createSoftwareSigner(options?: {
  /** 64 lowercase hex characters; random if left out. Never a real key. */
  secretKey?: string;
}): NostrSigner & { pubkey: string };
