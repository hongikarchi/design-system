// How long a frame takes while a list moves inside a pane, with and without glass, drawn by the graphics card and
// without one (a weak PC): node .scratch/pick-a-look/measure.ts
import path from 'node:path';
import { createServer } from 'vite';
import { launch, ROOT } from '../../scripts/check/edge.ts';

const HERE = path.join(ROOT, '.scratch/pick-a-look');
const PORT = 47875;
const vite = await createServer({
  root: ROOT,
  mode: 'sample',
  cacheDir: path.join(HERE, '.vite'),
  logLevel: 'error',
  server: { port: PORT, strictPort: true, host: '127.0.0.1', hmr: false, watch: null },
});
try {
  await vite.listen();
  for (const args of [[], ['--disable-gpu']]) {
    const browser = await launch(undefined, args);
    try {
      for (const look of ['default', 'neobrutalism', 'trial-bento', 'trial-glass', 'trial-neumorphism']) {
        const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
        await page.goto(
          `http://127.0.0.1:${PORT}/.scratch/pick-a-look/screen.html?look=${look}&ground=panels`,
        );
        await page.locator('.ui-app-frame').waitFor();
        await page.waitForTimeout(500);
        const times = await page.evaluate(
          () =>
            new Promise<number[]>((done) => {
              const list = document.querySelector<HTMLElement>('[data-side="end"] .ui-list')!;
              const all: number[] = [];
              let last = performance.now();
              const step = (now: number) => {
                all.push(now - last);
                last = now;
                list.style.marginTop = `${all.length % 40}px`;
                if (all.length < 120) requestAnimationFrame(step);
                else done(all.slice(20).sort((a, b) => a - b));
              };
              requestAnimationFrame(step);
            }),
        );
        console.log(args[0] ?? 'as is', look, `middle ${times[50]!.toFixed(1)} ms, slowest tenth ${times[90]!.toFixed(1)} ms`);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  await vite.close();
}
