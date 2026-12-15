/* api.ts: the one door between the screens and the program's operations. Their names and shapes are the shared contract
   (contracts/operations.ts). They are answered by the program's server (server.ts), or from the sample content
   (sample.ts) in Vite's modes `sample` and `test` and wherever the address asks for it with `?sample`. No screen
   imports either. */
import type { Api } from '../../../contracts/operations';
import { sampleApi } from './sample';
import { serverApi } from './server';

export * from '../../../contracts/operations';
const { MODE } = import.meta.env;
const sample =
  MODE === 'sample' || MODE === 'test' || new URLSearchParams(location.search).has('sample');
export const api: Api = sample ? sampleApi : serverApi;
/** Whether the server is there to serve a project's pages (화면 비교); the sample content has none. */
export const servesPages = !sample;
