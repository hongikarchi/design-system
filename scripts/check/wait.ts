// Waiting for what a check looks at, not for a number of milliseconds: a fixed wait is too short on a busy PC and too
// long on a quiet one (issue #244: a colour read 120 ms after it was typed is still on its way to the new one).
import type { Page } from 'playwright';

/** The longest a thing may take to come. Only a failing check waits this long. */
const LONGEST = 10_000;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Cond = unknown | (() => unknown | Promise<unknown>);

/** Asks until the answer is yes. An element that is not there yet counts as no. */
export async function until(cond: Cond, longest = LONGEST): Promise<boolean> {
  const end = Date.now() + longest;
  for (let gap = 20; ; gap = Math.min(gap * 1.5, 250)) {
    let yes: unknown = false;
    try {
      yes = typeof cond === 'function' ? await cond() : cond;
    } catch (e) {
      /* the browser is gone: there is nothing to wait for */
      if (/has been closed|crashed/.test(String(e))) throw e;
    }
    if (yes) return true;
    if (typeof cond !== 'function' || Date.now() > end) return false;
    await pause(gap);
  }
}

export interface Checks {
  /** One thing that must hold. Given as a function it is asked until it does. */
  ok(cond: Cond, what: string): Promise<void>;
  /** The last line, and whether all held. */
  end(): boolean;
}
export function checks(): Checks {
  const fails: string[] = [];
  let n = 0;
  return {
    async ok(cond, what) {
      n += 1;
      const held = await until(cond);
      console.log((held ? 'ok   ' : 'FAIL ') + what);
      if (!held) fails.push(what);
    },
    end() {
      fails.forEach((f) => console.log('FAIL ' + f));
      console.log(`${n - fails.length} of ${n} ok`);
      return !fails.length;
    },
  };
}

/** The page has drawn what the last press did: two frames went by, and no transition runs and no animation that ends.
    The catalogue's samples play by themselves, so theirs do not count. */
export const settled = (page: Page): Promise<unknown> =>
  page.evaluate(`new Promise((done) => {
    const end = performance.now() + 1000;
    const look = () => {
      const moving = document.getAnimations().some((a) =>
        a.playState === 'running' && a.effect && Number.isFinite(a.effect.getComputedTiming().endTime) &&
        (a instanceof CSSTransition || !a.effect.target?.closest('.cell')));
      if (!moving || performance.now() > end) done(); else requestAnimationFrame(look);
    };
    requestAnimationFrame(() => requestAnimationFrame(look));
  })`);

/** The pictures that give an element its size are in: an <img>, and one a style puts in the place of an element's words
    (`content: url()`), whose size the load event does not wait for. One that never comes is waited for as long as
    anything else, and is then measured as it is. */
export const picturesIn = (page: Page): Promise<boolean> =>
  until(() =>
    page.evaluate<boolean>(`[...document.body.querySelectorAll('*')].every((e) => {
      if (e.localName !== 'img' && !getComputedStyle(e).content.startsWith('url(')) return true;
      const { width, height } = e.getBoundingClientRect();
      return !e.checkVisibility() || ((e.complete ?? true) && width > 0 && height > 0);
    })`),
  );

/** Before a press where the last one closed a dialog or had the next one take its place: a person is not that fast, and
    a press in such haste is held back (src/lib/ui/second-press.ts, HASTE). */
export const unhurried = (page: Page): Promise<void> => page.waitForTimeout(400);

/** The served page is there: its script has run and drawn it, its fonts are in, its layout pages are fitted to their
    frames, and nothing moves. The pages are loaded by a script of their own, so the browser's load event is too early.
    The catalogue puts a card's sample in it when it comes near (#541); here all get theirs, for the checks that go
    through all cards, unless `all` is false: a check that does not is several times faster without them. */
export async function drawn(page: Page, all = true): Promise<void> {
  await page.waitForFunction(
    `!!document.querySelector('.cell, .tv-item, #open .layout-page, .wf-index, .wf-frame')`,
  );
  if (all) await page.evaluate('globalThis.UI?.fillAll?.()');
  await page.evaluate('document.fonts.ready.then(() => true)');
  await page.waitForFunction(
    `[...document.querySelectorAll('.layout-stage > .layout-page')].every((p) => !p.checkVisibility() || parseFloat(p.style.getPropertyValue('--_k')) > 0)`,
  );
  await settled(page);
}
