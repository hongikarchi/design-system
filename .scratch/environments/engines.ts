// What a check in the engine of Safari costs beside the one in Edge: the made-up screen at four widths, one page each,
// one engine after the other. Asks that nothing runs over the side, that the save button is in sight and that no field
// under a finger is written smaller than 16px. Uses Playwright's WebKit where it is installed and says so where not.
// node .scratch/environments/engines.ts
import { webkit, type Browser } from 'playwright';
import { launch } from '../../scripts/check/edge.ts';
import { settled } from '../../scripts/check/wait.ts';
import { bundled } from '../../scripts/check/bundled.ts';
import { scene, served } from './scene.ts';

const file = await bundled(scene);
const run = async (name: string, start: () => Promise<Browser>) => {
  const begun = Date.now();
  let b: Browser;
  try {
    b = await start();
  } catch (e) {
    return console.log(`${name}: not started (${(e as Error).message.split('\n')[0]})`);
  }
  try {
    const ready = Date.now();
    for (const [width, height] of [[390, 664], [844, 390], [820, 1180], [1440, 900]] as const) {
      const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 1440, isMobile: width < 1440 });
      const wrong: string[] = [];
      p.on('pageerror', (e) => wrong.push(e.message));
      await served(p);
      await p.addStyleTag({ content: file('.css') });
      await p.addScriptTag({ content: file('.js') });
      await p.evaluate('show({ sheet: true })');
      await settled(p); // the sheet has come up
      const seen = await p.evaluate(`(() => {
        const save = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === '저장').getBoundingClientRect();
        return { over: document.documentElement.scrollWidth - innerWidth, save: Math.round(innerHeight - save.bottom),
          field: Math.min(...[...document.querySelectorAll('.ui-bottom-sheet input')].map((e) => parseFloat(getComputedStyle(e).fontSize))) };
      })()`);
      console.log(name, `${width}x${height}`, JSON.stringify(seen), wrong.join(' '));
      await p.close();
    }
    console.log(`${name} ${b.version()}: started in ${ready - begun} ms, 4 screens in ${Date.now() - ready} ms`);
  } finally {
    await b.close();
  }
};
await run('chromium', () => launch());
await run('webkit', () => webkit.launch());
process.exit(0);
