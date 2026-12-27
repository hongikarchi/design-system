/* Throwaway (issues #432, #445, #447, #453, #446, #545): the parts on a page for a phone's own browser. The page asks the
   driver (drive.ts) what to run, and answers with what it measured. ?s=<scene>&n=<visit>. */
import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '../src/tokens/tokens.css';
import { AppFrame } from '../src/components/app-frame/AppFrame';
import { BottomSheet } from '../src/components/bottom-sheet/BottomSheet';
import { Button } from '../src/components/button/Button';
import { CommentBox } from '../src/components/comment-box/CommentBox';
import { DateRangePicker } from '../src/components/date-range-picker/DateRangePicker';
import { DetailPanel } from '../src/components/detail-panel/DetailPanel';
import { DropdownMenu, DropdownMenuItem } from '../src/components/dropdown-menu/DropdownMenu';
import { Kebab } from '../src/components/kebab/Kebab';
import { Modal } from '../src/components/modal/Modal';
import { Popover, PopoverAnchor } from '../src/components/popover/Popover';
import { Select } from '../src/components/select/Select';
import { UI } from '../src/lib/ui/ui';
import '../src/lib/ui/topics';
import '../src/lib/ui/topics/menu-icons.css';

const w = window as any;
w.saved = 0;
w.sent = 0;
const N = 7;
const n = Array.from({ length: N }, (_, i) => i);
const field = (i: number) => (
  <label key={i} className="ui-text-field"><span className="ui-label">{'칸 ' + (i + 1)}</span><input className="ui-input" data-field={i} /></label>
);
const fields = n.map(field);
const answers = <><Button>취소</Button><Button variant="primary" data-save="" onClick={() => (w.saved += 1)}>저장</Button></>;
const words = ['이름 바꾸기', '옮기기', '지우기'];
const rows = Array.from({ length: 30 }, (_, i) => <p key={i}>{'줄 ' + (i + 1)}</p>);

function Opened({ of }: { of: (p: { open: boolean; onClose: () => void }) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return <><Button id="open" onClick={() => setOpen(true)}>열기</Button>{of({ open, onClose: () => setOpen(false) })}</>;
}
const layer = (of: (p: any) => ReactNode) => <Opened of={of} />;
function Pop({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <PopoverAnchor><button className="ui-button" aria-haspopup="dialog" onClick={() => setOpen(!open)}>더 보기</button>
    <Popover open={open} onClose={() => setOpen(false)}>{children}</Popover></PopoverAnchor>;
}
const parts: Record<string, ReactNode> = {
  menu: <DropdownMenu trigger={<Kebab size="s" />}>{words.map((t) => <DropdownMenuItem key={t}>{t}</DropdownMenuItem>)}</DropdownMenu>,
  dates: <DateRangePicker label="기간" today="2026-12-10" />,
  popover: <Pop><input className="ui-input" aria-label="이름" data-inner="" /></Pop>,
  select: <Select label="종류" options={words} />,
};
const holding = (name: string) =>
  layer((p) => <BottomSheet type="content" title="새 도면" footer={answers} {...p}>{fields.slice(0, 5)}<div id="part">{parts[name]}</div>{fields.slice(5)}</BottomSheet>);
const framed = (children: ReactNode) => <AppFrame form="phone" topBar={<b>도면</b>} tabBar={<b>탭</b>}>{children}</AppFrame>;

const react: Record<string, () => ReactNode> = {
  'react-sheet': () => layer((p) => <BottomSheet type="content" title="새 도면" footer={answers} {...p}>{fields}</BottomSheet>),
  'react-modal': () => layer((p) => <Modal header="새 도면" footer={answers} {...p}>{fields}</Modal>),
  'react-modal-l': () => layer((p) => <Modal size="l" header="새 도면" footer={answers} {...p}>{fields}</Modal>),
  'react-panel': () => framed(<DetailPanel actions={answers} write={<><input className="ui-input" data-field="0" /><Button size="s" onClick={() => (w.sent += 1)}>보내기</Button></>}>{rows}</DetailPanel>),
  'react-comment': () => framed(<>{rows}<CommentBox onSend={() => { w.sent += 1; }} /></>),
  ...Object.fromEntries(Object.keys(parts).map((name) => [`react-sheet-${name}`, () => holding(name)])),
};

const input = (i: number) => `<label class="ui-text-field"><span class="ui-label">칸 ${i + 1}</span><input class="ui-input" data-field="${i}"></label>`;
const inputs = n.map(input).join('');
const buttons = '<button type="button" class="ui-button">취소</button><button type="button" class="ui-button" data-variant="primary" data-save onclick="saved += 1">저장</button>';
const dialog = (kind: string, title: string, body = inputs, more = '') =>
  `<button type="button" class="ui-button" id="open">열기</button><dialog class="ui-layer ${kind}" ${more} aria-label="새 도면"><form onsubmit="return false">${title}<div class="${kind}__body">${body}</div><footer class="${kind}__foot">${buttons}</footer></form></dialog>`;
const drawn = (id: string) => { const item = (UI as any).items.get(id); return item.render((UI as any).defaults(item)) as string; };
const plainParts: Record<string, string> = {
  menu: `<span data-ui="mi-pop"><button type="button" class="ui-kebab" popovertarget="row" aria-haspopup="menu" aria-label="더">⋯</button><div class="ui-float demo-mi-pop" id="row" popover role="menu">${words.map((t) => `<button type="button" class="ui-opt" role="menuitem">${t}</button>`).join('')}</div></span>`,
  date: drawn('date-picker'),
  time: drawn('time-picker'),
  popover: '<span class="ui-popover-anchor" data-ui="popover"><button type="button" class="ui-button" aria-haspopup="dialog">더 보기</button><div class="ui-popover ui-float" hidden><input class="ui-input" aria-label="이름" data-inner></div></span>',
};
const sheetTop = '<span class="ui-bottom-sheet__handle"></span><p class="ui-bottom-sheet__title">새 도면</p>';
const frame = (screen: string) => `<div class="ui-app-frame" data-form="phone" data-ui="app-frame"><header class="ui-app-frame__top"><b>도면</b></header><main class="ui-app-frame__screen">${screen}</main><div class="ui-app-frame__tab-bar"><b>탭</b></div></div>`;
const lines = Array.from({ length: 30 }, (_, i) => `<p>줄 ${i + 1}</p>`).join('');
const plain: Record<string, () => string> = {
  'html-sheet': () => dialog('ui-bottom-sheet', sheetTop),
  'html-drawer': () => dialog('ui-drawer', '<header class="ui-drawer__head"><h2>새 도면</h2></header>', inputs, 'data-side="right"'),
  'html-modal': () => dialog('ui-modal', '<header class="ui-modal__head"><h2>새 도면</h2></header>'),
  'html-modal-l': () => dialog('ui-modal', '<header class="ui-modal__head"><h2>새 도면</h2></header>', inputs, 'data-size="l" role="dialog"'),
  'html-panel': () => frame(`<section class="ui-detail-panel" data-foot="pinned"><div class="ui-detail-panel__body">${lines}</div><footer class="ui-detail-panel__foot"><form class="ui-detail-panel__write" onsubmit="return false"><input class="ui-input" data-field="0"><button type="button" class="ui-button" data-size="s" onclick="sent += 1">보내기</button></form><div class="ui-detail-panel__actions">${buttons}</div></footer></section>`),
  'html-comment': () => frame(lines + '<div class="ui-comment-box" data-state="rest" data-ui="comment-box"><textarea rows="1" aria-label="댓글"></textarea><span aria-live="polite"></span><div class="ui-comment-box__foot"><span class="ui-comment-box__answers"><button type="button" class="ui-button" data-variant="primary" data-size="s" onclick="sent += 1">보내기</button></span></div></div>'),
  'html-fields': () => `<div style="display:grid;gap:16px;padding:16px">${[['글자', 'text', '2026. 12. 10.'], ['날짜', 'date', '2026-12-10'], ['시간', 'time', '14:30'], ['둘 다', 'datetime-local', '2026-12-10T14:30'], ['글자', 'text', '14:30']].map(([t, type, v]) => `<label class="ui-text-field"><span class="ui-label">${t}</span><input class="ui-input" type="${type}" value="${v}"></label>`).join('')}${['date', 'time', 'datetime-local'].map((type) => `<label class="ui-text-field"><span class="ui-label">${type}, appearance none</span><input class="ui-input" type="${type}" value="${type === 'time' ? '14:30' : type === 'date' ? '2026-12-10' : '2026-12-10T14:30'}" style="-webkit-appearance: none; appearance: none"></label>`).join('')}<label class="ui-text-field"><span class="ui-label">비어 있는 날짜</span><input class="ui-input" type="date" style="-webkit-appearance: none; appearance: none"></label></div>`,
  ...Object.fromEntries(Object.keys(plainParts).map((name) => [`html-sheet-${name}`, () => dialog('ui-bottom-sheet', sheetTop, n.slice(0, 5).map(input).join('') + `<div id="part">${plainParts[name]}</div>` + input(5) + input(6))])),
};
w.names = [...Object.keys(react), ...Object.keys(plain)];

const about = new URLSearchParams(location.search);
const scene = about.get('s')!;
w.start = () => {
  document.querySelector('#aim')?.remove();
  const host = document.querySelector<HTMLElement>('#app')!;
  // a long page behind the layer, whose scroll folds the browser's bar
  if (about.has('long')) { host.style.cssText = 'height: 3000px'; document.head.append(Object.assign(document.createElement('style'), { textContent: '#open { position: fixed; top: 200px; left: 40px; }' })); }
  if (react[scene]) return flushSync(() => createRoot(host).render(react[scene]!()));
  host.innerHTML = plain[scene]!();
  UI.init(host);
  const d = host.querySelector('dialog');
  host.querySelector<HTMLElement>('#open')?.addEventListener('click', () => UI.open(d!));
};

/* what is measured: everything against what is seen (the visual viewport), so 0 is its top edge */
const view = window.visualViewport!;
/* where a rect of the page stands on the glass: an iPhone gives them from the edge of what is seen, however far that is
   moved (each press checks it); Chrome from the edge of the whole window */
const moved = () => (/iPhone/.test(navigator.userAgent) ? 0 : view.offsetTop);
const round = (x: number) => Math.round(x * 10) / 10;
const box = (el: Element | null | undefined) => {
  if (!el || !el.checkVisibility()) return null;
  const r = el.getBoundingClientRect();
  const hit = (y: number) => { const at = document.elementFromPoint(r.left + r.width / 2, y); return !!at && (el.contains(at) || at.contains(el) && at.matches('label')); };
  const [top, bottom] = [r.top - moved(), r.bottom - moved()];
  const inside = top >= -0.5 && bottom <= view.height + 0.5;
  return { top: round(top), bottom: round(bottom), left: round(r.left), right: round(r.right), seen: inside && [r.top + 3, (r.top + r.bottom) / 2, r.bottom - 3].every(hit) };
};
const pick = (css: string) => { const top = [...document.querySelectorAll('dialog[open], .ui-layer')].filter((e) => e.checkVisibility()).at(-1) ?? document; return top.querySelector(css) ?? document.querySelector(css); };
/* a person pushes the body until the thing is in sight; here it is done at once */
w.bring = (css: string) => {
  const el = pick(css)!;
  for (let up = el.parentElement; up; up = up.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(up).overflowY) || up.scrollHeight <= up.clientHeight) continue;
    const [it, room] = [el.getBoundingClientRect(), up.getBoundingClientRect()];
    up.scrollTop += (it.top + it.bottom) / 2 - (room.top + room.bottom) / 2 + (room.height > 120 ? 20 : -4);
    break;
  }
};
w.at = (css: string) => box(pick(css));
w.measure = () => {
  const a = document.activeElement;
  const typed = a && a.matches('input, textarea') ? a : null;
  const layer = [...document.querySelectorAll('.ui-layer')].filter((e) => e.checkVisibility()).at(-1) ?? document.querySelector('.ui-app-frame');
  const opener = document.querySelector('#part [aria-haspopup]');
  const list = [...document.querySelectorAll('#part .ui-float, body > .ui-float')].find((e) => e.checkVisibility());
  const [o, l] = [box(opener), box(list)];
  return {
    inner: innerHeight, client: document.documentElement.clientHeight, width: innerWidth, view: round(view.height), over: round(view.offsetTop), fixed: round(document.querySelector('#probe')!.getBoundingClientRect().top), scale: round(view.scale), page: round(scrollY),
    keyboard: !!layer?.hasAttribute('data-keyboard'), focus: a?.getAttribute('data-field') ?? (a?.hasAttribute('data-inner') ? 'inner' : a?.tagName.toLowerCase()),
    lengths: layer ? ['--_over', '--_seen'].map((name) => (layer as HTMLElement).style.getPropertyValue(name)).join(' ') : '',
    layer: box(layer), title: box(pick('.ui-bottom-sheet__title, .ui-drawer__head, .ui-modal__head, .ui-app-frame__top')),
    field: box(typed), save: box(pick('[data-save]')), send: box(pick('.ui-comment-box__answers button, .ui-detail-panel__write button, .ui-detail-panel__foot [data-size=s]')),
    scrolled: layer ? Math.round([layer, ...layer.querySelectorAll('*')].reduce((sum, e) => sum + e.scrollTop, 0)) : null, saved: w.saved, sent: w.sent,
    ...(o ? { opener: o, list: l, away: l && round(Math.max(l.top - o.bottom, o.top - l.bottom)) } : {}),
  };
};
/* waits until nothing has moved for half a second */
w.settle = async () => {
  let was = '', since = performance.now();
  const until = since + 8000;
  while (performance.now() < until) {
    const now = JSON.stringify(w.measure());
    if (now !== was) [was, since] = [now, performance.now()];
    else if (performance.now() - since > (/Android/.test(navigator.userAgent) ? 1000 : 500)) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  return w.measure();
};
w.log = [];
const probe = document.body.appendChild(Object.assign(document.createElement('i'), { id: 'probe' }));
probe.style.cssText = 'position: fixed; top: 0; left: 0; width: 1px; height: 1px; pointer-events: none';
const note = (e: Event) => {
  const t = e.target as any, p = e as PointerEvent;
  w.log.push([Math.round(performance.now()), e.type, t === view ? `${round(view.height)}+${round(view.offsetTop)}` : `${t.tagName?.toLowerCase()}${t.dataset?.field ?? ''}`, ...(p.clientX !== undefined ? [round(p.clientX), round(p.clientY - moved())] : [])]);
};
for (const kind of ['pointerdown', 'click', 'focusin', 'focusout', 'touchstart']) document.addEventListener(kind, note, true);
for (const kind of ['resize', 'scroll']) view.addEventListener(kind, note);
window.addEventListener('resize', () => w.log.push([Math.round(performance.now()), 'WINDOW resize', innerHeight]));
let last = '';
window.addEventListener('scroll', (e) => { const t = e.target as Element; const name = t === (document as any) ? `PAGE ${round(scrollY)}` : String(t.className).slice(0, 24); if (name !== last || t === (document as any)) w.log.push([Math.round(performance.now()), 'SCROLL', (last = name)]); }, true);
document.addEventListener('ui-keyboard', () => w.log.push([Math.round(performance.now()), 'MOVED']));
const hide = HTMLElement.prototype.hidePopover;
HTMLElement.prototype.hidePopover = function () { w.log.push([Math.round(performance.now()), 'HIDE', window.event?.type, new Error().stack?.split('\n').slice(1, 6).map((l) => l.trim().split('@')[0]!.slice(0, 40)).join('<')]); return hide.call(this); };
window.addEventListener('error', (e) => w.log.push([0, 'error', e.message]));

(async () => {
  const visit = about.get('n');
  for (;;) {
    try {
      const r = await fetch(`/next?n=${visit}`);
      if (r.status !== 200) continue;
      const { id, js } = await r.json();
      let v: unknown;
      try { v = await (0, eval)(js); } catch (e) { v = { error: String(e) }; }
      await fetch(`/did?id=${id}`, { method: 'POST', body: JSON.stringify(v ?? null) });
    } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
})();
