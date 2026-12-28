// What every Playwright check shares: the repository root, an installed browser (Microsoft Edge, the same channel on
// every office PC; Google Chrome where Edge is not installed, as on a Mac; no browser download) and a way to run a browser-side function kept as text, so the probes stay the same text the checks always ran.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, errors, type Browser, type Page } from 'playwright';
import { turn } from './turn.ts';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SHOTS = path.join(ROOT, '_check_shots');

/** The longest a browser may take to show a first empty page; it takes about a second, a few on a busy PC. */
const START = 60_000;
/** Begins what is said of a browser that did not: run-all.ts shows these lines beside the check's own. */
export const SILENT = 'browser: no answer';

/** A browser, once it is this run's turn on the PC (turn.ts). One that does not answer is started once more. `without`
    names what Playwright starts it with and this check does not want. */
export async function launch(
  longest = START,
  args: string[] = [],
  without: string[] = [],
): Promise<Browser> {
  await turn();
  const late = `${SILENT} within ${longest / 1000} s`;
  try {
    return slowed(await start(longest, args, without));
  } catch (e) {
    if (!(e instanceof errors.TimeoutError)) throw e;
    console.log(`${late} (${e.message.split('\n')[0]}); starting it a second time`);
  }
  try {
    return slowed(await start(longest, args, without));
  } catch (e) {
    if (!(e instanceof errors.TimeoutError)) throw e;
    throw new Error(`${late} at the second start either; nothing was checked`, { cause: e });
  }
}

/** A browser that has shown a page. Playwright limits only the start of the browser: the first page of one that stands
    still after it would be waited for without end. */
async function start(longest: number, args: string[], without: string[]): Promise<Browser> {
  const until = Date.now() + longest;
  const browser = await installed(longest, args, without);
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, fail) => {
    const stop = () => fail(new errors.TimeoutError('it started, but showed no page'));
    timer = setTimeout(stop, until - Date.now());
  });
  try {
    await Promise.race([browser.newPage().then((page) => page.close()), late]);
    return browser;
  } catch (e) {
    void browser.close(); // not waited for: what does not close within 30 s, or by the check's end, Playwright kills
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

async function installed(
  timeout: number,
  args: string[],
  ignoreDefaultArgs: string[],
): Promise<Browser> {
  try {
    return await chromium.launch({ channel: 'msedge', timeout, args, ignoreDefaultArgs });
  } catch (edgeError) {
    if (edgeError instanceof errors.TimeoutError) throw edgeError; // it is there, and silent
    try {
      return await chromium.launch({ channel: 'chrome', timeout, args, ignoreDefaultArgs });
    } catch (e) {
      throw e instanceof errors.TimeoutError ? e : edgeError;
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
