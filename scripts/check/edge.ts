// What every Playwright check shares: the repository root, an installed browser (Microsoft Edge, the same channel on
// every office PC; Google Chrome where Edge is not installed, as on a Mac; no browser download) and a way to run a browser-side function kept as text, so the probes stay the same text the checks always ran.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import { turn } from './turn.ts';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SHOTS = path.join(ROOT, '_check_shots');

/** A browser, once it is this run's turn on the PC (turn.ts). */
export async function launch(): Promise<Browser> {
  await turn();
  return slowed(await start());
}

async function start(): Promise<Browser> {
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

/** With DESIGN_SYSTEM_SLOW=6 every page runs six times slower, as on a busy PC: a check that only passes on a quiet one
    fails with it, every time. */
function slowed(browser: Browser): Browser {
  const rate = Number(process.env.DESIGN_SYSTEM_SLOW);
  if (!(rate > 1)) return browser;
  const slow = async (page: Page): Promise<Page> => {
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate });
    return page;
  };
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (o) => slow(await newPage(o));
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (o) => {
    const context = await newContext(o);
    const open = context.newPage.bind(context);
    context.newPage = async () => slow(await open());
    return context;
  };
  return browser;
}

/** A function written as text, called in the page with one argument: page.evaluate(call(JS, arg)). */
export function call(fn: string, arg?: unknown): string {
  return `(${fn})(${arg === undefined ? '' : JSON.stringify(arg)})`;
}
