/* api.ts: the one door between the screens and the program's operations. Their names and shapes are the shared contract
   (contracts/operations.ts). Until the server answers them all (#64) `api` answers from the sample content (sample.ts);
   the real one replaces that one line, and no screen changes. No screen imports sample.ts. */
import type { Api } from '../../../contracts/operations';
import { sampleApi } from './sample';

export * from '../../../contracts/operations';
export const api: Api = sampleApi;
