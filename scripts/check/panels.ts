// The window as panels, and what a look with edges changes in the parts (issue #632), as React components and as the
// same markup in a plain page:
//   split-view ground="panels": each pane is a panel with its own edge, apart on the ground, in the PC and the phone form,
//   in an app frame and alone; nothing cuts its shadow nor the ring of what has the focus; the divider stands between them
//   app-frame ground="panels": where the scrollbar stands, the ground is seen
//   answer-button in neobrutalism: the edge and the ground of the quiet button; without it, as it was
//   --font-mono: Hangul in it is drawn by the text face, Latin and digits by the mono face, each digit as wide
//
// node scripts/check/panels.ts        (about 15 s)
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, launch } from './edge.ts';
import { checks, settled } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import './src/tokens/tokens.css';
import { AnswerButton } from './src/components/answer-button/AnswerButton';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Button } from './src/components/button/Button';
import { SplitPane, SplitView } from './src/components/split-view/SplitView';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const long = Array.from({ length: 60 }, (_, i) => <p key={i}>도면 {i}</p>);
const split = (p) => <SplitView form="auto" heading="도면" actions={<Button size="s">새 도면</Button>} {...p}
  start={<SplitPane side="start" aria-label="목록" head={<Button size="s">목록</Button>}>{long}</SplitPane>}
  end={<SplitPane side="end" aria-label="내용" foot={<Button>저장</Button>}>{long}</SplitPane>} />;
const scenes = {
  frame: (p) => <AppFrame form="auto" ground="panels" side="메뉴">{split(p)}</AppFrame>,
  alone: (p) => <div style={{ height: '100vh' }}>{split(p)}</div>,
  scrolls: ({ full }) => <AppFrame form="auto" ground="panels" fullBleed={full} side="메뉴">{full === 'true' ? <div>{long}</div> : long}</AppFrame>,
  answers: () => <><Button variant="secondary">그만두기</Button><div><AnswerButton recommended="true">남쪽</AnswerButton>
    <AnswerButton>그대로</AnswerButton></div><AnswerButton filled="true">보내기</AnswerButton></>,
  mono: () => <>{['한글', 'Abc', ...'0123456789'].map((t) => <div key={t}><span className="ui-mono" data-t={t}>{t}</span></div>)}</>,
};
let root;
window.show = (name, plain, p = {}) => {
  root?.unmount(); root = null;
  const host = document.querySelector('#app'), what = scenes[name](p);
  if (!plain) return flushSync(() => (root = createRoot(host)).render(what));
  host.innerHTML = renderToStaticMarkup(what).replaceAll('class="ui-split-view"', '$& data-ui="split-view"');
  UI.init(host);
};
window.at = (e) => e.getBoundingClientRect();
window.colour = (role, prop = 'backgroundColor') => { const i = document.body.appendChild(document.createElement('i'));
  i.style[prop] = 'var(--color-' + role + ')'; const c = getComputedStyle(i)[prop]; i.remove(); return c; };
/** How far a box reaches out of the nearest edge of anything around it that cuts. */
window.cut = (e, out) => { const r = at(e); let most = -Infinity;
  for (let up = e.parentElement; up; up = up.parentElement) {
    if (getComputedStyle(up).overflow === 'visible' && up !== document.documentElement) continue;
    const u = at(up); most = Math.max(most, u.left - (r.left - out), u.top - (r.top - out), r.right + out - u.right, r.bottom + out - u.bottom); }
  return most; };
`;

const built = await build({
  stdin: { contents: app, resolveDir: ROOT, loader: 'tsx' },
  bundle: true,
  write: false,
  outdir: ROOT,
  jsx: 'automatic',
  external: ['/fonts/*'],
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'error',
});
const file = (ext: string) => built.outputFiles.find((f) => path.extname(f.path) === ext)!.text;

const { ok, end } = checks();
const b = await launch(undefined, [], ['--hide-scrollbars']); // they take their room, as on Windows
const pg = await b.newPage({ viewport: { width: 1440, height: 800 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
// the fonts are asked for by address, so the page has one
await pg.route('http://page.test/**', (route) => {
  const { pathname } = new URL(route.request().url());
  if (pathname.startsWith('/fonts/') && fs.existsSync(path.join(ROOT, 'public', pathname)))
    return route.fulfill({ path: path.join(ROOT, 'public', pathname) });
  return route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><meta charset="utf-8"><div id="app"></div>',
  });
});
await pg.goto('http://page.test/');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });
const cdp = await pg.context().newCDPSession(pg);
await cdp.send('DOM.enable');
await cdp.send('CSS.enable');

/** The colour of one point of what is seen. */
const pixel = async (x: number, y: number) => {
  const shot = await pg.screenshot({ clip: { x, y, width: 1, height: 1 } });
  return (await pg.evaluate(`(async () => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,${shot.toString('base64')}')).blob());
    const paint = new OffscreenCanvas(1, 1).getContext('2d'); paint.drawImage(image, 0, 0);
    return 'rgb(' + [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3).join(', ') + ')';
  })()`)) as string;
};

for (const plain of [false, true]) {
  const how = plain ? 'plain page' : 'React';
  const show = async (name: string, p = {}) => {
    await pg.evaluate(`show('${name}', ${plain}, ${JSON.stringify(p)})`);
    await settled(pg);
  };
  for (const theme of ['', 'dark', 'neobrutalism']) {
    await pg.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
    const look = `${how}, ${theme || 'light'}`;

    /* the two panes as panels */
    for (const width of [1440, 390])
      for (const place of ['frame', 'alone'])
        for (const panes of ['two', 'one']) {
          await pg.setViewportSize({ width, height: 800 });
          await show(place, { ground: 'panels', panes, resizable: 'true' });
          const seen = (await pg.evaluate(`(() => {
            const view = document.querySelector('.ui-split-view'), panes = [...view.querySelectorAll('.ui-split-view__pane')].filter((e) => e.checkVisibility());
            const s = panes.map((e) => getComputedStyle(e)), edge = getComputedStyle(document.documentElement).getPropertyValue('--line-edge');
            const line = view.querySelector('.ui-split-view__divider'), [a, z] = panes.map(at);
            return { count: panes.length,
              edged: s.every((c) => ['Top', 'Right', 'Bottom', 'Left'].every((k) => parseFloat(c['border' + k + 'Width']) >= 1 && c['border' + k + 'Style'] === 'solid')),
              ground: getComputedStyle(view).backgroundColor === colour('recessed'), panel: s.every((c) => c.backgroundColor === colour('surface')),
              shadow: s.every((c) => c.boxShadow !== 'none' && c.boxShadow.includes('4px 4px')), cut: Math.max(...panes.map((e) => cut(e, 4))),
              apart: z ? Math.round(z.left - a.right) : null, middle: z && line ? Math.round((at(line).left + at(line).right) / 2 - (a.right + z.left) / 2) : null,
              over: view.scrollWidth - view.clientWidth };
          })()`)) as Record<string, number | boolean | null>;
          const two = panes === 'two' && width === 1440;
          await ok(
            seen.count === (two ? 2 : 1) &&
              seen.edged === true &&
              seen.ground === true &&
              seen.panel === true &&
              seen.shadow === (theme === 'neobrutalism') &&
              (seen.cut as number) <= 0 &&
              seen.over === 0 &&
              (!two || ((seen.apart as number) >= 16 && Math.abs(seen.middle as number) <= 1)),
            `split view, ${look}, ${place} ${width}, ${panes}: panels apart on the ground, whole ${JSON.stringify(seen)}`,
          );
          /* the ring of all that the keys reach in it */
          const rings = [];
          await pg.evaluate(`document.activeElement?.blur()`);
          for (let i = 0; i < 12; i++) {
            await pg.keyboard.press('Tab');
            const ring =
              (await pg.evaluate(`(() => { const e = document.activeElement; if (!e?.closest('.ui-split-view')) return null;
              const s = getComputedStyle(e), out = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
              return { who: e.className, seen: s.outlineStyle !== 'none' && out >= -2, cut: Math.round(cut(e, out) * 10) / 10 }; })()`)) as {
                who: string;
                cut: number;
              } | null;
            if (ring) rings.push(ring);
          }
          await ok(
            rings.length > 2 && rings.every((r) => r.cut <= 0),
            `split view, ${look}, ${place} ${width}, ${panes}: no ring of the focus is cut ${JSON.stringify(rings.filter((r) => r.cut > 0))}`,
          );
        }

    /* moved as far as it goes, the other pane keeps its least, and what is said is what is drawn */
    await pg.setViewportSize({ width: 1100, height: 800 });
    await show('alone', { ground: 'panels', resizable: 'true', most: 900 });
    await pg.locator('.ui-split-view__divider').focus();
    await pg.keyboard.press('End');
    await settled(pg);
    const [said, start, other] = (await pg.evaluate(
      `[+document.querySelector('.ui-split-view__divider').getAttribute('aria-valuenow'), ...[...document.querySelectorAll('.ui-split-view__pane')].map((e) => at(e).width)]`,
    )) as [number, number, number];
    await ok(
      other >= 383.5 && (plain || Math.abs(said - start) <= 1),
      `split view, ${look}: at its widest the other pane keeps its least (${said}, ${start}, ${other})`,
    );

    /* not asked for: one ground, a hairline between the panes, nothing round them */
    await pg.setViewportSize({ width: 1440, height: 800 });
    await show('alone');
    const before =
      (await pg.evaluate(`(() => { const view = document.querySelector('.ui-split-view'), [a, z] = view.querySelectorAll('.ui-split-view__pane'), s = [a, z].map((e) => getComputedStyle(e));
      return [getComputedStyle(view).backgroundColor === colour('ground'), at(a).left, at(z).left - at(a).right, at(z).right, s[0].borderTopWidth, s[1].borderLeftWidth, s[0].boxShadow].join(); })()`)) as string;
    await ok(
      before === 'true,0,0,1440,0px,0px,none',
      `split view, ${look}: not asked for, as before (${before})`,
    );

    /* where the scrollbar stands */
    for (const width of [1440, 390])
      for (const full of ['false', 'true']) {
        await pg.setViewportSize({ width, height: 800 });
        await show('scrolls', { full });
        const strip = (await pg.evaluate(`(() => {
          const e = document.querySelector('.ui-app-frame__screen${full === 'true' ? ' > div' : ''}'), r = at(e);
          return { wide: e.offsetWidth - e.clientWidth, long: e.scrollHeight - e.clientHeight, x: Math.round(r.right - (e.offsetWidth - e.clientWidth) / 2), y: Math.round(r.top + r.height * 0.85), ground: colour('recessed') };
        })()`)) as { wide: number; long: number; x: number; y: number; ground: string };
        const drawn = await pixel(strip.x, strip.y);
        await ok(
          strip.wide > 0 && strip.long > 0 && drawn === strip.ground,
          `app frame, ${look}, ${width}${full === 'true' ? ', full bleed' : ''}: the ground at the scrollbar's place ${JSON.stringify({ ...strip, drawn })}`,
        );
      }
    await pg.setViewportSize({ width: 1440, height: 800 });

    /* an answer that is not the advised one */
    await show('answers');
    const [quiet, , plainOne, filled] = (await pg.evaluate(
      `[...document.querySelectorAll('.ui-button, .ui-answer-button')].map((e) => { const s = getComputedStyle(e); return [s.borderTopColor, s.backgroundColor]; })`,
    )) as [string, string][];
    const hover = await pg.evaluate(`colour('hover')`);
    const none = 'rgba(0, 0, 0, 0)';
    await ok(
      theme === 'neobrutalism'
        ? String(plainOne) === String(quiet) && filled![0] === quiet![0]
        : String(plainOne) === `${none},${hover}` && filled![0] === none,
      `answer button, ${look}: ${theme === 'neobrutalism' ? 'the edge and the ground of a quiet button' : 'as before'} ${JSON.stringify([quiet, plainOne, filled])}`,
    );

    /* Hangul among numbers and codes */
    await show('mono');
    await pg.evaluate(
      `Promise.all([...document.querySelectorAll('[data-t]')].map((e) => document.fonts.load('14px ' + getComputedStyle(e).fontFamily, e.textContent)))`,
    );
    await settled(pg);
    const { root } = await cdp.send('DOM.getDocument');
    const faces = async (t: string) => {
      const { nodeId } = await cdp.send('DOM.querySelector', {
        nodeId: root.nodeId,
        selector: `[data-t='${t}']`,
      });
      return (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts
        .map((f) => f.familyName)
        .join();
    };
    const [hangul, latin, digit] = [await faces('한글'), await faces('Abc'), await faces('7')];
    const widths = (await pg.evaluate(
      `[...new Set([...document.querySelectorAll('[data-t]')].filter((e) => /\\d/.test(e.textContent)).map((e) => at(e).width.toFixed(2)))]`,
    )) as string[];
    await ok(
      hangul.startsWith(theme === 'neobrutalism' ? 'Pretendard' : 'Noto Sans KR') &&
        latin.startsWith('JetBrains Mono') &&
        digit.startsWith('JetBrains Mono') &&
        widths.length === 1,
      `mono, ${look}: Hangul in the text face, the rest in the mono one ${JSON.stringify({ hangul, latin, digit, widths })}`,
    );
  }
}

await ok(!errs.length, `no script error ${errs.join('; ')}`);
await b.close();
process.exit(end() ? 0 : 1);
