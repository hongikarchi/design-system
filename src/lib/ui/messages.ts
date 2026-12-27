/* messages.ts: toast and snackbar: a short message at the page's edge that goes away by itself, read out by a screen
   reader. No DOM at import. */
import { $, $$, esc, on, type El } from './dom';
import { icon } from './icons';
import { overTabBar } from './over-tab-bar';

/** What ends the watch on a tab bar, for each kind of message. */
const over = new Map<string, () => void>();

const region = (kind: string): El => {
  let r: El | null = $(`.ui-${kind}-region`);
  if (!r) {
    r = document.createElement('div');
    r.className = `ui-${kind}-region`;
    r.setAttribute('role', 'status');
    r.setAttribute('aria-live', 'polite');
    document.body.append(r);
  }
  /* a modal dialog sits in the top layer; a message shown while one is open goes inside it,
     unless that dialog is already on its way out */
  const top = $$('dialog[open]')
    .filter((d) => !d.classList.contains('is-closing'))
    .pop();
  (top || document.body).append(r);
  over.get(kind)?.();
  over.set(kind, overTabBar(r));
  return r;
};
const leave = (el: HTMLElement) => {
  el.classList.add('is-leaving');
  setTimeout(() => el.remove(), 200);
};

export function toast(text: string, opt: { type?: string; duration?: number } = {}): HTMLElement {
  const el = document.createElement('div');
  el.className = 'ui-toast';
  el.dataset.type = opt.type || 'neutral';
  const name = { success: 'check', danger: 'alert' }[el.dataset.type];
  el.innerHTML = (name ? icon(name) : '') + `<span>${esc(text)}</span>`;
  region('toast').append(el);
  setTimeout(() => leave(el), opt.duration || 2400);
  return el;
}

/** A message with one thing to do. */
export function snackbar(
  text: string,
  opt: { action?: string; duration?: number; onAction?: () => void } = {},
): HTMLElement {
  const el = document.createElement('div');
  el.className = 'ui-snackbar';
  el.innerHTML = `<span>${esc(text)}</span>`;
  const timer = setTimeout(() => leave(el), opt.duration || 5000);
  if (opt.action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ui-snackbar__action';
    b.textContent = opt.action;
    on(b, 'click', () => {
      clearTimeout(timer);
      leave(el);
      if (opt.onAction) opt.onAction();
    });
    el.append(b);
  }
  const r = region('snackbar');
  r.replaceChildren(el); /* one snackbar at a time */
  return el;
}
