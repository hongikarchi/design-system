// Draws the pictures of issue #750 into out/: node .scratch/pick-a-look/draw.ts [part of a name ...]
// It starts Vite on a port of its own, on sample content (no server of the program, no project), and stops it again.
// With each picture it says the lowest contrast its words have on what is really behind them.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { createServer } from 'vite';
import { launch, ROOT } from '../../scripts/check/edge.ts';

const HERE = path.join(ROOT, '.scratch/pick-a-look');
const PORT = 47874;
const only = process.argv.slice(2);
interface Shot {
  name: string;
  /** A step of program.tsx, or the query of screen.html. */
  step?: string;
  screen?: string;
  height?: number;
}
const shots: Shot[] = [
  { name: 'a-choose', step: 'choose', height: 1010 },
  { name: 'b-one-large', step: 'large' },
  { name: 'c-before-saving', step: 'before', height: 820 },
  { name: 'd-after-saving', step: 'after', height: 980 },
  { name: 'trial-bento', screen: 'look=trial-bento&ground=panels' },
  { name: 'trial-glassmorphism', screen: 'look=trial-glass&ground=panels' },
  { name: 'trial-neumorphism', screen: 'look=trial-neumorphism&ground=panels' },
];

/* the commonest colour of the picture in a word's box is its ground; the word's own colour comes from its style */
const contrast = async (page: Page, png: Buffer): Promise<string> => {
  const low = await page.evaluate(
    async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const g = canvas.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(img, 0, 0);
      const light = (c: number[]) => {
        const [r, gr, b] = c.map((v) =>
          v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
        );
        return 0.2126 * r! + 0.7152 * gr! + 0.0722 * b!;
      };
      const found: { r: number; text: string }[] = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = n.textContent!.trim();
        const el = n.parentElement!;
        if (!text || el.closest('[inert], .ui-vh, script, style, [aria-disabled="true"]')) continue;
        if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const b = range.getBoundingClientRect();
        if (b.width < 2 || b.height < 2 || b.top < 0 || b.left < 0) continue;
        if (b.bottom > img.height || b.right > img.width) continue;
        const { data } = g.getImageData(b.left, b.top, Math.ceil(b.width), Math.ceil(b.height));
        const count = new Map<string, number>();
        for (let i = 0; i < data.length; i += 4) {
          const key = `${data[i]! & 252},${data[i + 1]! & 252},${data[i + 2]! & 252}`;
          count.set(key, (count.get(key) ?? 0) + 1);
        }
        const ground = [...count]
          .sort((x, y) => y[1] - x[1])[0]![0]
          .split(',')
          .map(Number);
        const word = (getComputedStyle(el).color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
        const [x, y] = [light(ground), light(word)].sort((p, q) => q - p);
        found.push({ r: (x! + 0.05) / (y! + 0.05), text: text.slice(0, 20) });
      }
      return found.sort((x, y) => x.r - y.r).slice(0, 3);
    },
    `data:image/png;base64,${png.toString('base64')}`,
  );
  return low.map((l) => `${l.r.toFixed(1)} "${l.text}"`).join(', ');
};

mkdirSync(path.join(HERE, 'out'), { recursive: true });
const vite = await createServer({
  root: ROOT,
  mode: 'sample',
  cacheDir: path.join(HERE, '.vite'),
  logLevel: 'error',
  optimizeDeps: { entries: ['index.html', '.scratch/pick-a-look/*.html'] },
  server: { port: PORT, strictPort: true, host: '127.0.0.1', hmr: false, watch: null },
});
try {
  await vite.listen();
  const browser = await launch();
  try {
    const at = `http://127.0.0.1:${PORT}`;
    const draw = async ({ name, step, screen, height = 900 }: Shot) => {
      const page = await browser.newPage({
        viewport: { width: 1440, height },
        reducedMotion: 'reduce',
      });
      page.on('pageerror', (e) => console.log('page error:', e.message));
      if (screen)
        await page.goto(`${at}/.scratch/pick-a-look/screen.html?${screen}`, {
          waitUntil: 'load',
        });
      else {
        await page.goto(`${at}/#project=office-site`);
        await page.locator('#barProj:not(:empty)').waitFor({ state: 'attached' });
        await page.waitForTimeout(500);
        await page.evaluate(
          `window.lookStep = '${step}'; import('/.scratch/pick-a-look/program.tsx').then(() => 0)`,
        );
        await page.locator('.look__shot iframe').first().waitFor();
      }
      for (const frame of page.frames()) {
        if (frame.url().includes('screen.html'))
          await frame.locator('.ui-app-frame').waitFor({ timeout: 15_000 });
        await frame.evaluate(() => document.fonts.ready.then(() => 0));
      }
      await page.waitForTimeout(700);
      const png = await page.screenshot({ path: path.join(HERE, 'out', `${name}.png`) });
      console.log(`${name}: lowest contrast ${await contrast(page, png)}`);
      await page.close();
    };
    const left = shots.filter(({ name }) => !only.length || only.some((o) => name.includes(o)));
    /* three pages at a time */
    const line = async () => {
      for (let s = left.shift(); s; s = left.shift()) await draw(s);
    };
    await Promise.all([line(), line(), line()]);
  } finally {
    await browser.close();
  }
} finally {
  await vite.close();
}
