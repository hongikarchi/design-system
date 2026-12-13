// What every Playwright check shares: the repository root, an installed browser (Microsoft Edge, the same channel on
// every office PC; Google Chrome where Edge is not installed, as on a Mac; no browser download) and a way to run a browser-side function kept as text, so the probes stay the same text the checks always ran.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from 'playwright';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SHOTS = path.join(ROOT, '_check_shots');

export async function launch(): Promise<Browser> {
  try {
    return await chromium.launch({ channel: 'msedge' });
  } catch (edgeError) {
    try {
      return await chromium.launch({ channel: 'chrome' });
    } catch {
      throw edgeError;
    }
  }
}

/** A function written as text, called in the page with one argument: page.evaluate(call(JS, arg)). */
export function call(fn: string, arg?: unknown): string {
  return `(${fn})(${arg === undefined ? '' : JSON.stringify(arg)})`;
}
