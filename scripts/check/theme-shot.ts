// Screenshot topics under a theme and report what did not follow it.
//
//   node scripts/check/theme-shot.ts sample [topic ...]
//   node scripts/check/theme-shot.ts dark [topic ...]
//   (no topic: every topic of the three systems, then the template viewer; "templates" alone: the viewer only)
//
// The theme file is loaded even if a page does not link it. Per topic it reports:
// - UI elements whose colour is still a default-theme colour the theme re-points (a hard-coded value);
// - page elements (inside .layout-page) still in a document colour under a theme that has a page block
//   (sample), or a light page whose paper is not white under a theme without one (dark);
// - drawing sheets whose paper is not white (paper stays white in every UI theme).
// Passes when every line says 0.
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { ROOT, SHOTS as OUT, call, launch } from './edge.ts';
import { page as served } from './served.ts';

const LIB = path.join(ROOT, 'src', 'lib');
const THEMES = path.join(ROOT, 'src', 'tokens', 'ui', 'themes');

const PROBE = String.raw`
(scope) => {
  const ui = [], page = [], sheets = [], papers = [];
  document.querySelectorAll(scope).forEach(el => {
    if (el.closest('svg') && el.tagName !== 'svg') return;
    if (el.matches('svg.draw-sheet')) { if (!el.dataset.drawTheme || el.dataset.drawTheme === 'paper') sheets.push(getComputedStyle(el).backgroundColor); return; }
    if (el.closest('.draw-sheet')) return;          // drawings keep their own paper and pens
    const cs = getComputedStyle(el), row = [cs.color, cs.backgroundColor, cs.borderTopColor];
    if (el.matches('.layout-page')) papers.push([el.dataset.mode, cs.backgroundColor]);
    (el.closest('.layout-page') ? page : ui).push(row);
  });
  return { ui, page, sheets, papers };
}
`;

interface Probe {
  ui: string[][];
  page: string[][];
  sheets: string[];
  papers: [string | undefined, string][];
}

// colours of the default UI theme that the sample theme re-points
const DEFAULT_ONLY = [
  'rgb(250, 250, 248)',
  'rgb(245, 244, 240)',
  'rgb(238, 237, 234)',
  'rgb(229, 228, 224)',
  'rgb(18, 18, 18)',
  'rgb(85, 85, 85)',
  'rgb(115, 115, 115)',
  'rgb(221, 220, 216)',
  'rgb(232, 231, 227)',
  'rgb(208, 102, 74)',
];
// colours of the document medium (src/tokens/layout/themes/document.css) that a page block re-points
const DOCUMENT_ONLY = [
  'rgb(22, 24, 29)',
  'rgb(59, 64, 73)',
  'rgb(106, 111, 120)',
  'rgb(138, 143, 152)',
  'rgb(214, 217, 222)',
  'rgb(227, 229, 233)',
  'rgb(255, 77, 26)',
  'rgb(246, 246, 244)',
  'rgb(21, 18, 15)',
  'rgb(5, 7, 12)',
];
const WHITE = 'rgb(255, 255, 255)';
const PAGE_BLOCK = new Set(['sample']); // themes that carry a block for .layout-page

function judge(theme: string, r: Probe): [number, number, number] {
  const staleUi =
    theme === 'sample'
      ? r.ui.filter((x) => x.some((c) => DEFAULT_ONLY.includes(c))).length
      : 0;
  const stalePage = PAGE_BLOCK.has(theme)
    ? r.page.filter((x) => x.some((c) => DOCUMENT_ONLY.includes(c))).length
    : r.papers.filter(([m, bg]) => m === 'light' && bg !== WHITE).length;
  const greyPaper = r.sheets.filter((bg) => bg !== WHITE && bg !== 'rgba(0, 0, 0, 0)').length;
  return [staleUi, stalePage, greyPaper];
}

async function themed(page: Page, theme: string): Promise<void> {
  // the theme's text as a style element: a served page may not load a stylesheet from file://
  if (!(await page.evaluate("!!document.querySelector('style[data-probe]')"))) {
    const tag = await page.addStyleTag({
      content: fs.readFileSync(path.join(THEMES, `${theme}.css`), 'utf8'),
    });
    await tag.evaluate((s) => {
      s.dataset.probe = '1';
    });
  }
  await page.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
  await page.waitForTimeout(500);
}

const args = process.argv.slice(2);
const theme = args[0];
if (!theme) {
  console.log('usage: node scripts/check/theme-shot.ts <theme> [topic ... | templates]');
  process.exit(2);
}
let asked = args.slice(1);
const withTemplates = !asked.length || asked.includes('templates');
asked = asked.filter((a) => a !== 'templates');
const onlyTemplates = args.length === 2 && args[1] === 'templates';
const stems = (d: string) =>
  fs
    .readdirSync(path.join(LIB, d))
    .filter((f) => f.endsWith('.ts') || f.endsWith('.js'))
    .map((f) => path.basename(f, path.extname(f)))
    .filter((s) => s !== 'index');
const topics = onlyTemplates
  ? []
  : asked.length
    ? asked
    : [...new Set(['ui/topics', 'drawing/topics', 'catalog/layout'].flatMap(stems))].sort();
fs.mkdirSync(OUT, { recursive: true });
let bad = 0;
const b = await launch();
const page = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errs: string[] = [];
page.on('pageerror', (e) => errs.push(e.message));
for (const t of topics) {
  await page.goto(await served('catalog', `?topic=${t}`));
  await page.waitForTimeout(500);
  await themed(page, theme);
  const r: Probe = await page.evaluate(
    call(PROBE, '.cell[data-id] .cell__stage, .cell[data-id] .cell__stage *'),
  );
  const [sUi, sPage, sPaper] = judge(theme, r);
  bad += sUi + sPage + sPaper;
  const shot = `${t}_${theme}_1920.png`;
  await page.screenshot({ path: path.join(OUT, shot) });
  console.log(
    `${t}: ${r.ui.length} ui, ${r.page.length} page elements | not following the theme: ui ${sUi}, pages ${sPage}, drawing paper ${sPaper}  -> ${shot}`,
  );
}
if (withTemplates) {
  await page.goto(await served('templates'));
  await page.waitForTimeout(800);
  await themed(page, theme);
  const r: Probe = await page.evaluate(call(PROBE, '.layout-page, .layout-page *'));
  const [, sPage, sPaper] = judge(theme, r);
  bad += sPage + sPaper;
  const shot = `template-viewer_${theme}_1920.png`;
  await page.screenshot({ path: path.join(OUT, shot) });
  console.log(
    `templates: ${r.papers.length} pages, ${r.page.length} elements | not following the theme: pages ${sPage}, drawing paper ${sPaper}  -> ${shot}`,
  );
}
if (errs.length) {
  console.log(['script errors:', ...errs].join('\n  '));
  bad += errs.length;
}
await b.close();
console.log(!bad ? 'OK' : `${bad} problem(s)`);
