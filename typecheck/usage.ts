// Compiled by `pnpm run typecheck`, never run: the declarations must describe how the package is
// used, or this stops compiling.
import {
  OrbitDBNostrIdentityProviderFunction,
  checkNostrIdentity,
  configureNostrIdentity,
  detectNostrSigner,
  npubFromId,
  verifyNostrIdentity,
  type IdentityDocument,
} from '@le-space/orbitdb-identity-provider-nostr';
import { createSoftwareSigner } from '@le-space/orbitdb-identity-provider-nostr/testing';

configureNostrIdentity({ apps: ['pad.le-space.de'] });
configureNostrIdentity({ anyApp: true });

export async function example(identity: IdentityDocument): Promise<string> {
  const found = await detectNostrSigner({ timeoutMs: 1000 });
  const nip44: boolean = found.available ? found.nip44 : false;

  const provider = OrbitDBNostrIdentityProviderFunction({
    signer: createSoftwareSigner(),
    app: 'pad.le-space.de',
  });
  const instance = await provider();
  const id: string = await instance.getId();
  const verified: boolean = await OrbitDBNostrIdentityProviderFunction.verifyIdentity(identity);

  const check = await checkNostrIdentity(identity, { apps: ['pad.le-space.de'] });
  const reason = check.valid ? check.app : check.reason;
  return [nip44, id, verified, reason, await verifyNostrIdentity(identity), npubFromId(id)].join();
}
