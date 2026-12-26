/* large-view.ts: a page template, large.
   The dialog fills the window but a margin: a bar (name, frame, grid, slots, previous and next template, close)
   over a live page fitted to the rest. Escape and the backdrop close it (behaviours.ts); G, S, F and the arrows as in the
   template viewer. The grid and the slot boxes are Layout.overlay (src/lib/layout/overlay.ts). */
import { UI, type El, type Props } from '../ui/ui';
import { Layout, type Frame } from '../layout/layout';
import { seg } from './segments';

const { $, on, esc, icon } = UI;
const byId = (id: string) => document.getElementById(id) as El;

/** The large view of the catalogue: `state` is what is chosen on the page, `select` chooses the item shown large. */
export const largeView = (
  state: { sel: string | null; p: Props },
  select: (id: string) => void,
) => {
  const big: {
    id: string | null;
    frame: string | null;
    grid: boolean;
    slots: boolean;
    [k: string]: any;
  } = { id: null, frame: null, grid: false, slots: false };
  const bigPage = () => $('#big .layout-page');
  const overlay = () => {
    const pg = bigPage();
    if (pg && Layout.overlay) Layout.overlay(pg, { grid: big.grid, slots: big.slots });
  };
  const bigList = () =>
    UI.topics
      .filter((t) => t.system === 'layout')
      .flatMap((t) => t.items)
      .filter((i) => i.template);
  const renderBig = () => {
    const dlg = byId('big'),
      it = UI.items.get(big.id!)!,
      t = Layout.templates[it.template]!,
      L = UI.lay.labels;
    const chip = (k: string, ko: string, key: string) =>
      `<button type="button" class="ui-chip" data-type="filter" data-toggle data-big-show="${k}" aria-pressed="${big[k]}" title="${ko} (${key})">${ko}</button>`;
    dlg.innerHTML = `<header class="big__bar">
        <b class="big__name">${esc(it.ko)}</b><span class="big__en ui-mono">${esc(it.en)}</span>
        ${
          t.frames.length > 1
            ? seg(
                'bigFrame',
                '틀',
                t.frames.map((f) => [f, L[f]] as [string, string]),
                big.frame!,
              )
            : `<span class="big__only ui-mono">${L[t.frames[0]!]}</span>`
        }
        <span class="big__gap"></span>
        ${chip('grid', '그리드', 'G')}${chip('slots', '슬롯', 'S')}
        <span class="bar__sep"></span>
        <button type="button" class="tb" data-big-step="-1" title="앞 템플릿 (←)">${icon('chevron-left')}<span class="ui-vh">앞 템플릿</span></button>
        <button type="button" class="tb" data-big-step="1" title="다음 템플릿 (→)">${icon('chevron-right')}<span class="ui-vh">다음 템플릿</span></button>
        <button type="button" class="tb" data-close title="닫기 (Esc)">${icon('close')}<span class="ui-vh">닫기</span></button>
      </header>
      <div class="big__view">${UI.lay.stage(Layout.page(t.id, { frame: big.frame as Frame }), { live: true })}</div>`;
    UI.init(dlg);
    UI.lay.watch(dlg);
    overlay();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(overlay);
    const p = new URLSearchParams(location.hash.slice(1));
    p.set('big', big.id + (big.frame !== t.frames[0] ? '/' + big.frame : ''));
    history.replaceState(null, '', location.pathname + location.search + '#' + p);
  };
  const openBig = (id: string, frame?: string) => {
    const it = UI.items.get(id),
      t = it && it.template && Layout.templates[it.template];
    if (!t) return;
    big.id = id;
    big.frame =
      frame && t.frames.includes(frame as Frame)
        ? frame
        : state.sel === id && t.frames.includes(state.p.frame)
          ? state.p.frame
          : t.frames[0]!;
    const dlg = byId('big') as HTMLDialogElement;
    if (!dlg.open) UI.open(dlg);
    renderBig();
    if (state.sel !== id && byId(id)) select(id);
  };
  const stepBig = (d: number) => {
    const ids = bigList().map((i) => i.id),
      i = ids.indexOf(big.id!) + d;
    if (i >= 0 && i < ids.length) openBig(ids[i]!);
  };

  const press = (t: El) => {
    const sh = t.closest<HTMLElement>('[data-big-show]');
    if (sh) {
      big[sh.dataset.bigShow!] = sh.getAttribute('aria-pressed') === 'true';
      return overlay();
    }
    const st = t.closest<HTMLElement>('[data-big-step]');
    if (st) return stepBig(+st.dataset.bigStep!);
  };
  const showFrame = (frame: string) => {
    big.frame = frame;
    renderBig();
  };
  /* the keys are the large view's while it stands open, but for those of a field in it */
  const takesKey = (e: KeyboardEvent & { target: El }) => {
    const dlg = byId('big');
    return (
      dlg &&
      dlg.open &&
      !dlg.classList.contains('is-closing') &&
      !e.defaultPrevented &&
      !e.target.matches('input, textarea, select')
    );
  };
  const key = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowright' || k === 'arrowleft') {
      e.preventDefault();
      return stepBig(k === 'arrowright' ? 1 : -1);
    }
    if (k === 'g' || k === 's') {
      const w = k === 'g' ? 'grid' : 'slots';
      big[w] = !big[w];
      const b = $(`#big [data-big-show="${w}"]`);
      if (b) b.setAttribute('aria-pressed', String(big[w]));
      return overlay();
    }
    if (k === 'f') {
      const fr = Layout.templates[UI.items.get(big.id!)!.template]!.frames;
      big.frame = fr[(fr.indexOf(big.frame as Frame) + 1) % fr.length]!;
      return renderBig();
    }
  };
  /* once #big is on the page */
  const wire = () =>
    on(byId('big'), 'close', () => {
      big.id = null;
      byId('big').innerHTML = '';
      const p = new URLSearchParams(location.hash.slice(1));
      p.delete('big');
      history.replaceState(
        null,
        '',
        location.pathname + location.search + (p.toString() ? '#' + p : ''),
      );
    });
  return { openBig, press, showFrame, takesKey, key, wire };
};
