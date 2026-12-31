// The key of the trials: anyone can sign with it, and only a window that a check builds for itself trusts it.
import { createPrivateKey, createPublicKey } from 'node:crypto';

const seed = Buffer.alloc(32, 'trial');
const der = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]);
const pair = createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });

/** As SPARKLE_PRIVATE_KEY and as desktop/mac/assets/sparkle-public-key.txt hold theirs. */
export const TRIAL_PRIVATE = seed.toString('base64');
export const TRIAL_PUBLIC = createPublicKey(pair)
  .export({ format: 'der', type: 'spki' })
  .subarray(-32)
  .toString('base64');
