// The window as panels, and what a look with edges changes in the parts (issue #632), as React components and as the
// same markup in a plain page:
//   split-view ground="panels": each pane is a panel with its own edge, apart on the ground, in the PC and the phone form,
//   in an app frame and alone; nothing cuts its shadow nor the ring of what has the focus; the divider stands between them
//   app-frame ground="panels": where the scrollbar stands, the ground is seen
//   answer-button in neobrutalism: the edge and the ground of the quiet button, thinner than the advised one's; without
//   it, as it was; the words of all stand under each other
// and what a look with edges must not take away (issue #637):
//   app-frame: the current place of the bar, the rail and the side menu reads and is told apart, on every ground
//   switch: off it does not look on, and its edge or its track stands off the page
//   masked-value: neither the group nor a row has a box in the look with edges (issue #697)
//   gauge, the ring at 25 and 50%: its end is cut straight
//   status-tag look="text": as heavy and as large as the row it stands in
//   schedule-bars: no mark of the axis on another and no name of an event on another or on a dot, at any width; a
//   name cut or without room for it is still read
//   --font-mono: Hangul in it is drawn by the text face, Latin and digits by the mono face, each digit as wide
// The panes are measured at 1440 and 390, the axis of the schedule bars at widths of 180 to 1400, where a date
// that is over has a sign and a word. All in the default look, dark, `neobrutalism` and `bento`, whose panels have no edge.
//
// node scripts/check/panels.ts        (about 25 s)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import './src/tokens/tokens.css';
import { AnswerButton } from './src/components/answer-button/AnswerButton';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Button } from './src/components/button/Button';
import { Gauge } from './src/components/gauge/Gauge';
import { MaskedValue, MaskedValueGroup } from './src/components/masked-value/MaskedValue';
import { ScheduleBars } from './src/components/schedule-bars/ScheduleBars';
import { SideNav, SideNavGroup, SideNavItem } from './src/components/side-nav/SideNav';
import { SplitPane, SplitView } from './src/components/split-view/SplitView';
import { StatusTag } from './src/components/status-tag/StatusTag';
import { Switch } from './src/components/switch/Switch';
import { TabBar } from './src/components/tab-bar/TabBar';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const long = Array.from({ length: 60 }, (_, i) => <p key={i}>도면 {i}</p>);
const split = (p) => <SplitView form="auto" heading="도면" actions={<Button size="s">새 도면</Button>} {...p}
  start={<SplitPane side="start" aria-label="목록" head={<Button size="s">목록</Button>}>{long}</SplitPane>}
  end={<SplitPane side="end" aria-label="내용" foot={<Button>저장</Button>}>{long}</SplitPane>} />;
const places = [['home', '홈'], ['folder', '도면'], ['bell', '알림']].map(([icon, label]) => ({ id: icon, icon, label }));
const row = (o) => ({ id: o.end, title: '도면 ' + o.end, start: '2026-12-01', ...o });
const scenes = {
  places: ({ form, ...p }) => <AppFrame form={form} rail="true" {...p} railContent={<TabBar side="left" labels="true" items={places} />}
    side={<SideNav name="작업판"><SideNavGroup aria-label="곳"><SideNavItem aria-current="page" href="#a" meta="P-01">도면</SideNavItem>
      <SideNavItem href="#b" meta="P-02">일정</SideNavItem></SideNavGroup></SideNav>} tabBar={<TabBar items={places} />}>{long}</AppFrame>,
  switches: () => <div style={{ padding: 20, background: 'var(--color-surface)' }}><Switch>자동 저장</Switch><Switch defaultChecked>알림</Switch></div>,
  masked: () => <><MaskedValueGroup><MaskedValue name="출입문" /><MaskedValue name="금고" /></MaskedValueGroup><MaskedValue name="창고" />
    <MaskedValue look="line" name="서랍" /></>,
  ring: ({ value, wide }) => <Gauge form="ring" value={value} label="진행" style={{ width: wide }} />,
  status: () => ['body', 'title'].map((w) => <p key={w} style={{ font: 'var(--weight-' + w + ') 17px/1.4 var(--font-sans)' }}><span>도면 </span><StatusTag look="text" status="doing" /></p>),
  schedule: ({ from, to, today, events = [['2026-12-07', '중간 제출'], ['2026-12-08', '모형 반입'], ['2026-12-09', '심의']] }) => <ScheduleBars {...{ from, to, today }} heading="일정" rows={[row({ end: '2026-12-08' }), row({ end: '2026-12-20' })]}
    events={events.map(([date, label]) => ({ date, label }))} />,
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
/** How far apart two colours are, as WCAG counts it. */
window.ratio = (...two) => { const [a, b] = two.map((c) => { const [r, g, b] = c.match(/[\\d.]+/g).map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b; }).sort((x, y) => y - x); return Math.round((a + 0.05) / (b + 0.05) * 100) / 100; };
/** How far a box reaches out of the nearest edge of anything around it that cuts. */
window.cut = (e, out) => { const r = at(e); let most = -Infinity;
  for (let up = e.parentElement; up; up = up.parentElement) {
    if (getComputedStyle(up).overflow === 'visible' && up !== document.documentElement) continue;
    const u = at(up); most = Math.max(most, u.left - (r.left - out), u.top - (r.top - out), r.right + out - u.right, r.bottom + out - u.bottom); }
  return most; };
`;

const file = await bundled(app);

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
  for (const theme of ['', 'dark', 'neobrutalism', 'bento']) {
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
              seen.edged === (theme !== 'bento') &&
              seen.ground === true &&
              seen.panel === true &&
              seen.shadow === (theme === 'neobrutalism') &&
              (seen.cut as number) <= 0 &&
              seen.over === 0 &&
              (!two ||
                ((seen.apart as number) >= (theme === 'bento' ? 12 : 16) &&
                  Math.abs(seen.middle as number) <= 1)),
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

    /* not asked for: one ground, a hairline between the panes, nothing round them; the look with edges draws panels */
    await pg.setViewportSize({ width: 1440, height: 800 });
    const drawnAs = async (props?: Record<string, string>) => {
      await show('alone', props);
      return (await pg.evaluate(`(() => { const view = document.querySelector('.ui-split-view'), [a, z] = view.querySelectorAll('.ui-split-view__pane'), s = [a, z].map((e) => getComputedStyle(e));
      return [getComputedStyle(view).backgroundColor === colour('ground'), at(a).left, at(z).left - at(a).right, at(z).right, s[0].borderTopWidth, s[1].borderLeftWidth, s[0].boxShadow].join(); })()`)) as string;
    };
    const unasked = await drawnAs();
    const bare = 'true,0,0,1440,0px,0px,none';
    if (['neobrutalism', 'bento'].includes(theme)) {
      const asked = await drawnAs({ ground: 'panels' });
      await ok(
        unasked === asked && unasked !== bare,
        `split view, ${look}: not asked for, panels as where they are (${unasked})`,
      );
    } else await ok(unasked === bare, `split view, ${look}: not asked for, as before (${unasked})`);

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
    const [quiet, advised, plainOne, filled] = (await pg.evaluate(
      `[...document.querySelectorAll('.ui-button, .ui-answer-button')].map((e) => { const s = getComputedStyle(e), line = getComputedStyle(e, '::before');
        const edge = line.content === 'none' ? s : line; return [edge.borderTopColor, s.backgroundColor, edge.borderTopWidth]; })`,
    )) as [string, string, string][];
    const words = (await pg.evaluate(
      `[...document.querySelectorAll('.ui-answer-button')].map((e) => { const r = at(e), t = at(e.querySelector('.ui-answer-button__title')); return [t.left - r.left, t.top - r.top, r.height].join(); })`,
    )) as string[];
    const hover = await pg.evaluate(`colour('hover')`);
    const none = 'rgba(0, 0, 0, 0)';
    await ok(
      theme === 'neobrutalism'
        ? String(plainOne) === String(quiet) &&
            filled![0] === quiet![0] &&
            parseFloat(plainOne![2]) < parseFloat(advised![2])
        : String(plainOne!.slice(0, 2)) === `${none},${hover}` && filled![0] === none,
      `answer button, ${look}: ${theme === 'neobrutalism' ? 'the edge and the ground of a quiet button, thinner than the advised one' : 'as before'} ${JSON.stringify([quiet, advised, plainOne, filled])}`,
    );
    await ok(
      new Set(words).size === 1,
      `answer button, ${look}: the words of all at one place (${words.join(' | ')})`,
    );

    /* where the reader is, on every ground of the frame */
    for (const ground of ['page', 'recessed', 'panels'])
      for (const sheet of ground === 'recessed' ? ['screen', 'none'] : ['screen'])
        for (const form of ['phone', 'pc']) {
          await show('places', { form, ground, sheet });
          const bars = form === 'phone' ? ['tab-bar'] : ['tab-bar', 'side-nav'];
          for (const bar of bars) {
            const items = (await pg.evaluate(
              `[...document.querySelectorAll('.ui-${bar}__item')].filter((e) => e.checkVisibility()).slice(0, 2).map((e) => { const r = at(e);
                const words = ['', '.ui-side-nav__meta'].map((s) => s ? e.querySelector(s) : e).filter(Boolean).map((w) => getComputedStyle(w).color);
                return { words, x: Math.round(r.left + 5), y: Math.round(r.top + r.height / 2) }; })`,
            )) as { words: string[]; x: number; y: number }[];
            const [here, there] = await Promise.all(
              items.map(async (one) => ({ words: one.words, ground: await pixel(one.x, one.y) })),
            );
            const seen = (await pg.evaluate(
              `(({ here, there }) => ({ reads: Math.min(...here.words.map((w) => ratio(w, here.ground))), ground: here.ground !== there.ground, ink: ratio(here.words[0], there.words[0]) }))(${JSON.stringify({ here, there })})`,
            )) as { reads: number; ground: boolean; ink: number };
            await ok(
              seen.reads >= 4.5 && (seen.ground || seen.ink >= 3),
              `${bar}, ${look}, ${form}, ${ground}${sheet === 'none' ? ' without a sheet' : ''}: the current place reads and is told apart ${JSON.stringify(seen)}`,
            );
          }
        }

    /* off is not on */
    await show('switches');
    const [off, on] =
      (await pg.evaluate(`[...document.querySelectorAll('.ui-switch__track')].map((e) => { const s = getComputedStyle(e), t = getComputedStyle(e, '::after');
      const edge = /^(rgb\\([^)]*\\)).* ([\\d.]+)px inset$/.exec(s.boxShadow), page = colour('surface'), edged = edge && +edge[2] >= 1;
      return { track: s.backgroundColor, off: Math.max(ratio(s.backgroundColor, page), edged ? ratio(edge[1], page) : 0), thumb: ratio(t.backgroundColor, s.backgroundColor) }; })`)) as {
        track: string;
        off: number;
        thumb: number;
      }[];
    const [fill, full] = (await pg.evaluate(
      `['${off!.track}', '${on!.track}'].map((c) => ratio(c, colour('surface')))`,
    )) as [number, number];
    await ok(
      off!.off >= 3 && off!.thumb >= 3 && on!.thumb >= 3 && fill < full,
      `switch, ${look}: off stands off the page, and is filled more faintly than on ${JSON.stringify({ off, on, fill, full })}`,
    );

    /* the edge of masked values */
    await show('masked');
    const edges = (await pg.evaluate(
      `[...document.querySelectorAll('.ui-masked-value-group, .ui-masked-value')].map((e) => { const s = getComputedStyle(e).boxShadow; return s !== 'none' && !s.startsWith('rgba(0, 0, 0, 0)'); })`,
    )) as boolean[];
    await ok(
      edges.length === 5 && !edges.includes(true),
      `masked value, ${look}: no box round the group nor a row (${edges})`,
    );

    /* the end of the ring, on both sides of the line it is cut on */
    for (const wide of [72, 104, 120])
      for (const value of [50, 25]) {
        await show('ring', { value, wide });
        const { x, y } = (await pg.evaluate(
          `(() => { const r = at(document.querySelector('.ui-gauge svg')); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`,
        )) as { x: number; y: number };
        const seen: string[] = [];
        for (const side of [-3, 2])
          for (const far of [0.38, 0.42, 0.45]) {
            const [across, along] = [side, far * wide];
            seen.push(
              await (value === 50
                ? pixel(x + across, y + along)
                : pixel(x + along, y - 1 - across)),
            );
          }
        await ok(
          new Set(seen.slice(0, 3)).size === 1 &&
            new Set(seen.slice(3)).size === 1 &&
            seen[0] !== seen[3],
          `gauge, ${look}, ${wide} wide: the ring at ${value}% ends straight ${JSON.stringify(seen)}`,
        );
      }

    /* the words of a status in a row */
    await show('status');
    const rows = (await pg.evaluate(
      `[...document.querySelectorAll('p')].map((p) => [...p.children].map((e) => { const s = getComputedStyle(e); return [s.fontWeight, s.fontSize, s.color].join(); }))`,
    )) as [string, string][];
    await ok(
      rows.every(([a, z]) => a === z) && rows[0]![0] !== rows[1]![0],
      `status tag, ${look}: as the words beside it ${JSON.stringify(rows)}`,
    );

    /* the marks of the axis, at every width of a window */
    for (const span of [
      { from: '2026-12-01', to: '2026-12-31', today: '2026-12-10' },
      { from: '2026-12-01', to: '2027-01-21', today: '2026-12-10' },
      { from: '2026-09-20', to: '2027-08-31', today: '2026-12-28' },
    ]) {
      await show('schedule', span);
      const over =
        (await pg.evaluate(`(() => { const host = document.querySelector('#app'), bad = [];
        for (let w = 180; w <= 1400; w += 10) { host.style.width = w + 'px';
          const marks = [...document.querySelectorAll('.ui-schedule-bars__axis > span')].filter((e) => at(e).width > 0).map((e) => ({ t: e.textContent, ...at(e).toJSON() })).sort((a, b) => a.left - b.left);
          marks.slice(1).forEach((m, i) => { if (marks[i].right > m.left) bad.push(w + ': ' + marks[i].t + ' ' + m.t); });
          if (!marks.some((m) => m.t === '${span.today.slice(8)}')) bad.push(w + ': no today'); }
        host.style.width = ''; return bad; })()`)) as string[];
      await ok(
        !over.length,
        `schedule bars, ${look}, ${span.from} to ${span.to}: no mark on another at 180 to 1400 ${JSON.stringify(over.slice(0, 5))}${over.length > 5 ? ` and ${over.length - 5} more` : ''}`,
      );
    }
    /* the names of the events: short ones, long ones, close ones, the last at the end */
    for (const events of [
      [
        ['2026-12-15', '건축주 회의'],
        ['2026-12-29', '중간 검토'],
        ['2027-01-06', '건축주 회의'],
        ['2027-01-14', '현장 방문'],
      ],
      [
        ['2026-12-04', '건축주와 함께 보는 중간 회의'],
        ['2026-12-18', '모형 반입과 설치'],
        ['2026-12-21', '심의'],
        ['2027-01-16', '현장을 함께 돌아보는 날'],
      ],
    ]) {
      await show('schedule', { from: '2026-12-01', to: '2027-01-24', today: '2026-12-30', events });
      const [under, seen] =
        (await pg.evaluate(`(() => { const host = document.querySelector('#app'), bad = [], seen = new Set();
        const dots = [...document.querySelectorAll('.ui-schedule-bars__event')], names = dots.map((e) => e.querySelector('.ui-schedule-bars__name'));
        for (let w = 180; w <= 1400; w += 10) { host.style.width = w + 'px';
          const right = at(document.querySelector('.ui-schedule-bars')).right, wide = names.map((e) => at(e).width > 1 && at(e));
          wide.forEach((n, i) => { if (!n) return; seen.add(i);
            if (n.width < 20 || n.right > right + 0.5) bad.push(w + ': ' + names[i].textContent + ' ' + Math.round(n.width));
            [...dots.map(at), ...wide.filter((m, k) => m && k !== i)].forEach((m) => { if (m.left < n.right && n.left < m.right) bad.push(w + ': ' + names[i].textContent + ' on another'); }); }); }
        host.style.width = ''; return [bad, seen.size]; })()`)) as [string[], number];
      await ok(
        !under.length && seen === events.length,
        `schedule bars, ${look}, ${events[0]![1]}: no name of an event on another or on a dot at 180 to 1400, each is seen where there is room (${seen}) ${JSON.stringify(under.slice(0, 5))}${under.length > 5 ? ` and ${under.length - 5} more` : ''}`,
      );
      await pg.evaluate(`document.querySelector('#app').style.width = '180px'`);
      const read = await pg.locator('.ui-schedule-bars').ariaSnapshot();
      await pg.evaluate(`document.querySelector('#app').style.width = ''`);
      await ok(
        events.every(([, label]) => read.includes(label!)),
        `schedule bars, ${look}, ${events[0]![1]}: a name cut or left out at 180 is read in full`,
      );
    }
    await show('schedule', { from: '2026-12-01', to: '2027-01-21', today: '2026-12-10' });
    const heard = await pg.locator('.ui-schedule-bars').ariaSnapshot();
    const unseen = (await pg.evaluate(
      `[...document.querySelectorAll('.ui-schedule-bars__event[data-words="none"]')].map((e) => e.title)`,
    )) as string[];
    await ok(
      unseen.length > 0 &&
        unseen.every((t) => / \d{4}\.\d\d\.\d\d$/.test(t) && heard.includes(t.slice(0, -11))),
      `schedule bars, ${look}: a name left out for room is read, and is in the title (${unseen})`,
    );
    const [past, coming] = (await pg.evaluate(
      `[...document.querySelectorAll('.ui-schedule-bars__end')].map((e) => [e.querySelectorAll('.ui-icon').length, e.textContent, at(e).height])`,
    )) as [number, string, number][];
    await ok(
      past![2] === coming![2] &&
        past![0] === 1 &&
        past![1].endsWith('지남') &&
        coming![0] === 0 &&
        !/지남/.test(coming![1]),
      `schedule bars, ${look}: a date that is over has a sign and a word, on one line ${JSON.stringify([past, coming])}`,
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
