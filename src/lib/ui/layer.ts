/* layer.ts: what opens over the page, each a <dialog class="ui-layer ...">: a modal, a sheet, a drawer. Opened with
   openLayer, or by a press on data-open="#id"; closed with closeLayer, by data-close inside it, by Escape and by a press
   on its backdrop (not with data-strict="true"). No DOM at import: a page calls wireLayers() once. */
import { aboveKeyboard } from './above-keyboard';
import { $, $$, on } from './dom';
import { showRefused } from './refused-field';
import { holdSecondPress } from './second-press';

/** What ends the closing of each layer that closes now. */
const closing = new WeakMap<HTMLDialogElement, () => void>();

export function openLayer(d: HTMLDialogElement | null | undefined): void {
  if (!d) return;
  closing.delete(d); // opened again while it closes: it stays
  d.classList.remove('is-closing');
  if (d.open) return;
  d.showModal();
  on(d, 'close', aboveKeyboard(d), { once: true });
  on(d, 'close', showRefused(d), { once: true });
}

export function closeLayer(d: HTMLDialogElement | null | undefined): void {
  if (!d || !d.open || d.classList.contains('is-closing')) return;
  d.classList.add('is-closing');
  const end = (by?: unknown) => {
    if (closing.get(d) !== end) return; // done, or opened again
    closing.delete(d);
    /* messages that were shown inside this dialog outlive it */
    $$('.ui-toast-region, .ui-snackbar-region', d).forEach((r) =>
      (
        $$('dialog[open]')
          .filter((x) => x !== d && !x.classList.contains('is-closing'))
          .pop() || document.body
      ).append(r),
    );
    d.classList.remove('is-closing');
    if (!(by instanceof Event)) d.close();
  };
  closing.set(d, end);
  on(d, 'beforetoggle', end, { once: true }); // the page closes it itself, and may open it again at once
  /* its own movement: the end of one inside it is told here too, as an event */
  Promise.all(d.getAnimations().map((a) => a.finished)).then(end, end);
  setTimeout(end, 260); // where no frame is drawn, as in a tab in the background, it does not end
}

/* on the backdrop: the dialog itself is told, and the point is outside its box */
const onBackdrop = (e: any) => {
  if (!e.target.matches?.('dialog.ui-layer')) return false;
  const { left, right, top, bottom } = e.target.getBoundingClientRect();
  return e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom;
};

/** Listens on the document for what opens and closes a layer, those added later too. Once for a page. */
export function wireLayers(): void {
  holdSecondPress();
  let begun = false;
  on(document, 'pointerdown', (e) => (begun = onBackdrop(e)), true);
  on(document, 'click', (e) => {
    const opener = e.target.closest('[data-open]');
    if (opener) openLayer($(opener.dataset.open));
    const closer = e.target.closest('[data-close]');
    if (closer) closeLayer(closer.closest('dialog'));
    /* a press that began in the dialog and ended elsewhere, as when words are chosen by dragging, is told as one on the
       dialog itself too; a click() by code has no place */
    if (e.isTrusted ? begun && onBackdrop(e) : e.target.matches?.('dialog.ui-layer'))
      if (e.target.dataset.strict !== 'true') closeLayer(e.target);
  });
  on(
    document,
    'cancel',
    (e) => {
      if (e.target.matches && e.target.matches('dialog.ui-layer')) {
        e.preventDefault();
        closeLayer(e.target);
      }
    },
    true,
  );
}
