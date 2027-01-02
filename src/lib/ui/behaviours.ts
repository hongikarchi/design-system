/* behaviours.ts: the behaviour every component shares, put on UI (ui.ts). Parts are wired by name from data-ui; floating
   surfaces (float.ts), dialogs (layer.ts), toasts and snackbars (messages.ts); the shared parts menu, tabs, radios and
   pick, each in the file of its name, and the attribute data-toggle. Each of those files can be taken without this one.
   This one listens on the document once, when it loads. */
import { float, rove } from './float';
import { closeLayer, openLayer, wireLayers } from './layer';
import { wireMenu } from './menu';
import { snackbar, toast } from './messages';
import { wirePick } from './pick';
import { wireRadios } from './radios';
import { wireTabs } from './tabs';
import { keepTip } from './tip-place';
import { UI, $$, on } from './ui';

const parts = UI.parts;

/* ---------- wiring ---------- */

UI.part = (name, fn) => {
  parts[name] = fn;
};
UI.init = (root = document) => {
  $$('[data-ui]', root).forEach((el) => {
    if (el.uiReady) return;
    el.uiReady = true;
    el.dataset.ui!.split(/\s+/).forEach((n) => {
      if (!parts[n]) return console.warn(`UI: no part named "${n}"`);
      try {
        parts[n]!(el);
      } catch (err) {
        console.error(`UI: part "${n}" failed`, err);
      }
    });
  });
};

/* ---------- on UI ---------- */

UI.float = float;
UI.rove = rove;
UI.open = openLayer;
UI.close = closeLayer;
UI.toast = toast;
/* done: a toast after the action, by UI.toast, which a page may have put its own in place of */
UI.snackbar = (text, { done, ...opt } = {}) =>
  snackbar(text, {
    ...opt,
    onAction: () => {
      if (opt.onAction) opt.onAction();
      if (done) UI.toast(done);
    },
  });

UI.part('menu', wireMenu);
UI.part('tabs', wireTabs);
UI.part('radios', wireRadios);
UI.part('pick', wirePick);

/* ---------- on the document ---------- */

wireLayers();
for (const kind of ['pointerover', 'focusin'])
  on(document, kind, (e) => {
    const anchor = e.target.closest?.('.ui-tooltip-anchor');
    if (anchor) keepTip(anchor);
  });
on(document, 'click', (e) => {
  const t = e.target.closest('[data-toast]');
  if (t) UI.toast(t.dataset.toast, { type: t.dataset.toastType });
  const s = e.target.closest('[data-snackbar]');
  if (s)
    UI.snackbar(s.dataset.snackbar, {
      action: s.dataset.snackbarAction,
      done: s.dataset.snackbarDone,
    });
  const g = e.target.closest('[data-toggle]');
  if (g) g.setAttribute('aria-pressed', String(g.getAttribute('aria-pressed') !== 'true'));
  /* sample links go nowhere */
  const a = e.target.closest('a[href="#"]');
  if (a) e.preventDefault();
});
