// What a search has found and what waits for what, used by keys: the command palette, the dependency map and the head of
// the side menu, each as the React component and as the registry's markup wired by UI.init (#638).
//   command palette: of two rows with the same words the one that is marked is run, told by its id; the row the arrows
//     marked stays marked when more is found over it, and typing marks the first again; a group still looked for and one
//     that could not be are said to a screen reader outside the list, and no more once all is there
//   a group to try again: its line is the last row, for the arrows, Enter and a press; the palette stays open, nothing is
//     marked while it is looked for, then its first row, or its line again
//   dependency map: Tab enters it once, the arrows go from one thing to the next and Tab leaves; it comes back to the
//     same thing, one that is pressed stays in the map's one way in, and Alt with an arrow is the browser's; what waits
//     for something hidden or on each other cannot be started, says so by name, and its lines are dashed and stay in the
//     map's frame
//   side menu: a head whose list the page opens says whether it is open
//   node scripts/check/found-and-waiting.ts
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const app = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { CommandPalette } from './src/components/command-palette/CommandPalette';
import { DependencyMap } from './src/components/dependency-map/DependencyMap';
import { SideNav } from './src/components/side-nav/SideNav';
import exported from './src/lib/catalog/markup.json';
import { commandRows, wireCommandPalette } from './src/lib/ui/behaviours/search/command-palette';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const same = (id, group) => ({ id, group, label: '1층 평면도', glyph: 'file', keys: '', said: '' });
const all = { late: [same('top', '맨 위'), same('north', '증축'), same('south', '신축')], early: [same('north', '증축'), same('south', '신축')] };
window.ran = [];
const Palette = () => {
  const [come, setCome] = useState('early');
  window.come = () => flushSync(() => setCome('late'));
  const groups = all[come].map(({ id, group, label }) => ({ label: group, items: [{ id, label }] }));
  if (come === 'early') groups.push({ label: '자료', items: [], status: 'searching' }, { label: '메일', items: [], status: 'failed' });
  return <CommandPalette open groups={groups} onRun={(id) => ran.push(id)} />;
};
const Retry = () => {
  const [mail, setMail] = useState('failed');
  window.mail = (to) => flushSync(() => setMail(to));
  return <CommandPalette open onRun={(id) => ran.push(id)} groups={[
    { label: '작업', items: [{ id: 'work', label: '도면' }] },
    mail === 'come' ? { label: '메일', items: [{ id: 'mail', label: '답장' }] }
      : { label: '메일', items: [], status: mail, onRetry: () => { ran.push('again'); setMail('searching'); } },
  ]} />;
};
const nodes = [['a', '지반 조사'], ['b', '평면 확정', 1], ['c', '기초 도면'], ['d', '창호 도면'], ['e', '허가 도서'], ['f', '견적 요청']].map(([id, title, waits]) => ({ id, title, waits }));
const links = ['ac', 'bc', 'bd', 'ce', 'de', 'df', 'fd'].map(([from, to]) => ({ from, to }));
const Head = () => {
  const [open, setOpen] = useState(false);
  return <SideNav name="작업판" onSwitch={() => setOpen(!open)} switchOpen={open} />;
};
const scenes = {
  palette: () => <Palette />,
  retry: () => <Retry />,
  map: () => <><button>앞</button><DependencyMap circles nodes={nodes} links={links} /><button>뒤</button></>,
  head: () => <Head />,
};
const variant = (id, key, value) => exported.components.find((c) => c.id === id).variants.find((v) => v.changed[key] === value).html;
const plain = {
  palette: (host) => {
    host.innerHTML = variant('command-palette', 'state', 'searching').replace(' data-ui="command-palette"', '').replace(/^<div ([^>]*?)data-static role="dialog"/, '<dialog $1').replace(/<\\/div>$/, '</dialog>');
    const el = host.firstElementChild, list = el.querySelector('[role=listbox]');
    const write = (rows, waiting) => (list.innerHTML = commandRows(rows, '', list.id, waiting));
    write(all.early, [{ group: '자료', status: 'searching' }, { group: '메일', status: 'failed' }]);
    window.come = () => write(all.late);
    wireCommandPalette(el, { onRun: (row) => ran.push(row.dataset.id) });
    el.showModal();
  },
  retry: (host) => {
    host.innerHTML = variant('command-palette', 'state', 'retry').replace(' data-ui="command-palette"', '').replace(/^<div ([^>]*?)data-static role="dialog"/, '<dialog $1').replace(/<\\/div>$/, '</dialog>');
    const el = host.firstElementChild, list = el.querySelector('[role=listbox]');
    const row = (id, group, label) => ({ id, group, label, glyph: 'file', keys: '', said: '' });
    window.mail = (to) => (list.innerHTML = commandRows([row('work', '작업', '도면'), ...(to === 'come' ? [row('mail', '메일', '답장')] : [])], '', list.id,
      to === 'come' ? [] : [{ group: '메일', status: to, retry: true }]));
    mail('failed');
    wireCommandPalette(el, { onRun: (r) => ran.push(r.dataset.id), onRetry: (group) => { ran.push('again'); mail('searching'); } });
    el.showModal();
  },
  map: (host) => {
    // both of the sample's: the one the page gives, and the circle
    host.innerHTML = '<button>앞</button>' + variant('dependency-map', 'circles', 'true') + '<button>뒤</button>';
    UI.init(host);
  },
  given: (host) => { host.innerHTML = variant('dependency-map', 'waits', 'given'); UI.init(host); },
  head: (host) => { host.innerHTML = variant('side-nav', 'switch-open', 'false'); UI.init(host); },
};
let root;
window.show = (name, still) => {
  root?.unmount(); root = null; window.ran = [];
  const host = document.querySelector('#app');
  if (still) plain[name](host); else flushSync(() => (root = createRoot(host)).render(scenes[name]()));
};
`;
const file = await bundled(app);

const { ok, end } = checks();
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1440, height: 800 } });
const errs: string[] = [];
pg.on('pageerror', (e) => errs.push(e.message));
await pg.setContent('<!doctype html><div id="app"></div>');
await pg.addStyleTag({ content: file('.css') });
await pg.addScriptTag({ content: file('.js') });
const key = (...keys: string[]) =>
  keys.reduce((last, k) => last.then(() => pg.keyboard.press(k)), Promise.resolve());

for (const still of [false, true]) {
  const how = still ? 'plain page' : 'React';
  const show = async (name: string) => {
    await pg.evaluate(`show('${name}', ${still})`);
    await settled(pg);
  };

  const ran = () => pg.evaluate<string>('String(ran)');
  const marked = () =>
    pg.evaluate<string>(`(() => {
      const on = [...document.querySelectorAll('[role=option]')], at = on.findIndex((x) => x.ariaSelected === 'true');
      const tied = document.querySelector('[role=combobox]').getAttribute('aria-activedescendant') === (on[at]?.id ?? null);
      return at + 1 + ' of ' + on.length + (tied ? '' : ', the field names another');
    })()`);
  const told = () => pg.locator('dialog [role=status]').textContent();
  await show('palette');
  await pg.locator('dialog input').focus();
  await ok(
    async () => (await told()) === '자료: 찾는 중, 메일: 찾지 못했습니다',
    `${how}, palette: what is not all there is said outside the list (${await told()})`,
  );
  await key('ArrowDown');
  await ok((await marked()) === '2 of 2', `${how}, palette: the arrow marks the second`);
  await pg.evaluate('come()');
  await ok(
    async () => (await marked()) === '3 of 3',
    `${how}, palette: it stays marked when one more is found over it (${await marked()})`,
  );
  await ok(async () => (await told()) === '', `${how}, palette: with all there nothing is said`);
  await key('Enter');
  await ok(
    async () => (await ran()) === 'south',
    `${how}, palette: of two with the same words the marked one is run (${await ran()})`,
  );
  await show('palette');
  await pg.locator('dialog input').focus();
  await key('ArrowDown');
  await pg.locator('dialog input').fill('평면');
  await ok(
    async () => (await marked()) === '1 of 2',
    `${how}, palette: typing marks the first again (${await marked()})`,
  );
  await pg.evaluate('come()');
  await ok(
    async () => (await marked()) === '1 of 3',
    `${how}, palette: and the first it stays while nobody moved it (${await marked()})`,
  );

  const again = async (what: string, want: string) => {
    const now = `${await ran()} | ${await marked()} | ${await told()}`;
    await ok(now === want, `${how}, try again: ${what} (${now})`);
  };
  await show('retry');
  await pg.locator('dialog input').focus();
  await ok(
    (await marked()).startsWith('1 of 2'),
    `${how}, try again: the first row found is marked (${await marked()})`,
  );
  const named = pg.getByRole('option', { name: '메일: 찾지 못했습니다, 다시 시도', exact: true });
  await ok((await named.count()) === 1, `${how}, try again: the row says what it does, of which`);
  await key('ArrowDown');
  await settled(pg);
  await again('the arrow reaches it', ' | 2 of 2 | 메일: 찾지 못했습니다');
  await key('Enter');
  await settled(pg);
  await again('Enter tries, and nothing is marked', 'again | 0 of 1 | 메일: 찾는 중');
  await key('Enter');
  await settled(pg);
  await again('a second Enter runs nothing else', 'again | 0 of 1 | 메일: 찾는 중');
  await pg.evaluate("mail('failed')");
  await settled(pg);
  await again('failed anew, its line is marked', 'again | 2 of 2 | 메일: 찾지 못했습니다');
  await named.click();
  await settled(pg);
  await again('a press tries too', 'again,again | 0 of 1 | 메일: 찾는 중');
  await ok(
    await pg.evaluate(
      "document.querySelector('dialog').open && document.activeElement.matches('input')",
    ),
    `${how}, try again: the palette stays open, with the focus in its field`,
  );
  await pg.evaluate("mail('come')");
  await settled(pg);
  await again('found, its first row is marked', 'again,again | 2 of 2 | ');
  await key('Enter');
  await ok(async () => (await ran()) === 'again,again,mail', `${how}, try again: and run`);
  await show('retry');
  await pg.locator('dialog input').focus();
  await key('ArrowUp', 'Enter', 'ArrowDown');
  await settled(pg);
  await again('the arrows go on from none', 'again | 1 of 1 | 메일: 찾는 중');

  const at = () =>
    pg.evaluate<string>(
      `(document.activeElement.querySelector('.ui-dependency-map__title') ?? document.activeElement).textContent.slice(0, 5)`,
    );
  const goes = async (keys: string[], to: string, what: string) => {
    await key(...keys);
    await ok(async () => (await at()) === to, `${how}, map: ${what} (${await at()})`);
  };
  await show('map');
  await pg.getByRole('button', { name: '앞', exact: true }).focus();
  await goes(['Tab'], '지반 조사', 'Tab enters it at the first');
  await goes(['ArrowUp', 'ArrowLeft'], '지반 조사', 'an arrow with nothing there stays');
  await goes(['ArrowDown'], '평면 확정', 'down goes along the column');
  await goes(['ArrowRight', 'ArrowRight'], '견적 요청', 'right goes to the next columns');
  await goes(['Alt+ArrowUp'], '견적 요청', "Alt with an arrow is the browser's");
  await goes(['Tab'], '뒤', 'Tab leaves it');
  await goes(['Shift+Tab'], '견적 요청', 'Shift+Tab comes back to the same thing');
  await goes(['ArrowLeft', 'Enter', 'Tab', 'Shift+Tab'], '창호 도면', 'so it does after a press');
  await ok(
    (await pg.locator('.ui-dependency-map [tabindex="0"]').count()) === 1,
    `${how}, map: one way in`,
  );
  const ready = (title: string) =>
    pg
      .locator('.ui-dependency-map__node', { hasText: title })
      .last()
      .evaluate((n) => n.hasAttribute('data-ready'));
  await ok(
    (await pg.getByRole('button', { name: /서로 기다림\s*: 견적 요청\. 앞 작업 2건/ }).count()) ===
      1 && !(await ready('창호 도면')),
    `${how}, map: what waits on another that waits on it says so by name, and cannot be started`,
  );
  const lines = await pg.evaluate<{ dashed: number; out: number }>(`(() => {
    const frame = document.querySelector('.ui-dependency-map').getBoundingClientRect();
    const all = [...document.querySelectorAll('.ui-dependency-map__line')];
    return {
      dashed: all.filter((x) => getComputedStyle(x).strokeDasharray !== 'none').length,
      out: all.filter((x) => { const r = x.getBoundingClientRect(); return r.left < frame.left || r.right > frame.right || r.bottom > frame.bottom; }).length,
    };
  })()`);
  await ok(
    lines.dashed === 2 && lines.out === 0,
    `${how}, map: the two lines of the circle are dashed and in the frame (${JSON.stringify(lines)})`,
  );
  if (still) await show('given');
  await ok(
    !(await ready('평면 확정')) && (await ready('지반 조사')),
    `${how}, map: what waits for something hidden cannot be started, the one beside it can`,
  );

  await show('head');
  const head = pg.locator('.ui-side-nav__head');
  const open = () => head.getAttribute('aria-expanded');
  const was = await open();
  await head.click();
  await ok(
    async () => was === 'false' && (await open()) === 'true',
    `${how}, side menu: the head says that the page's list is closed, then open`,
  );
  await head.click();
  await ok(async () => (await open()) === 'false', `${how}, side menu: and closed again`);
}
await ok(!errs.length, `no script errors ${errs.join(' | ')}`);
await b.close();
process.exit(end() ? 0 : 1);
