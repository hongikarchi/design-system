// One sheet of a look's screens per width: node .scratch/bento/montage.ts bento
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from '../../scripts/check/edge.ts';
const OUT = path.join(ROOT, '.shots', 'bento');
const look = process.argv[2] ?? 'bento';
const browser = await launch();
try {
  const page = await browser.newPage();
  for (const [w, show, cols] of [[1440, 960, 2], [1180, 800, 2], [820, 480, 4], [390, 312, 6]]) {
    const files = fs.readdirSync(OUT).filter((f) => f.startsWith(look + '-') && f.endsWith(`-${w}.png`) && !f.startsWith('bento-dark') );
    await page.setViewportSize({ width: (show + 12) * cols + 12, height: 400 });
    await page.setContent(`<body style="margin:0;background:#777;display:flex;flex-wrap:wrap;gap:12px;padding:12px">${files.map((f) => `<img width=${show} src="data:image/png;base64,${fs.readFileSync(path.join(OUT, f)).toString('base64')}">`).join('')}`);
    await page.screenshot({ path: path.join(OUT, `all-${look}-${w}.png`), fullPage: true });
  }
} finally { await browser.close(); }
