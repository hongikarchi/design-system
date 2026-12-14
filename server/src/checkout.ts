import { createHash } from 'node:crypto';
import path from 'node:path';
import { HOME } from './resources.ts';

/* Which checkout of the program answers at the port: a second development start of the same checkout shares the server
   that runs, and one of another checkout must not take it for its own (scripts/program-server.ts). */

export const CHECKOUT_HEADER = 'x-design-system-checkout';
export const CHECKOUT = createHash('sha256')
  .update(path.resolve(HOME).toLowerCase())
  .digest('hex')
  .slice(0, 16);
