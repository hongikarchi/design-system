/* refused-field.ts: a save that is refused shows where. The body of a sheet, a drawer or a modal scrolls, and its answers
   may stay under it, so the first refused field can be out of sight when the button is pressed. After a press on a button
   of the foot, or a form that is sent, the first field that is or turns `aria-invalid` is scrolled into what is seen, with
   its label and its message. The focus stays where it is. Whoever moves first has it: a page that scrolls or moves the
   focus by itself, and a person who goes on, are left alone. No DOM at import. */
import { MOVED, seenIn } from './above-keyboard';

/** How long an answer from a server is waited for, in ms. */
const WAIT = 10_000;
/** What is left between the field and an edge, in px. */
const EDGE = 8;

const refusedIn = (layer: HTMLElement) =>
  [...layer.querySelectorAll<HTMLElement>('[aria-invalid="true"]')].find(
    (field) => field.getClientRects().length,
  );

/** What scrolls around the field, no further out than the layer. */
const scrollerOf = (field: HTMLElement, layer: HTMLElement) => {
  for (let el = field.parentElement; el && layer.contains(el); el = el.parentElement)
    if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY))
      return el;
};

/** From the top of the label to the end of the message, wherever the two stand. */
const placeOf = (field: HTMLElement) => {
  const told = ['aria-describedby', 'aria-errormessage']
    .flatMap((name) => field.getAttribute(name)?.split(/\s+/) ?? [])
    .map((id) => document.getElementById(id));
  const around = field.closest('label, [role="group"], [data-state="error"]');
  const rects = [field, around, ...((field as HTMLInputElement).labels ?? []), ...told]
    .filter((el) => el?.getClientRects().length)
    .map((el) => el!.getBoundingClientRect());
  return {
    top: Math.min(...rects.map((rect) => rect.top)),
    bottom: Math.max(...rects.map((rect) => rect.bottom)),
  };
};

const show = (field: HTMLElement, layer: HTMLElement) => {
  const el = scrollerOf(field, layer);
  if (!el) return;
  const { top, bottom: end } = seenIn(el, field);
  let place: { top: number; bottom: number } = placeOf(field);
  if (place.bottom - place.top > end - top - 2 * EDGE) place = field.getBoundingClientRect();
  const under = Math.max(place.bottom + EDGE - end, 0);
  el.scrollBy({
    top: Math.min(place.top - EDGE - top, under),
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
};

/** Four frames on: the message is laid out, and a scroll or a focus of the page's own has been told. */
const later = (done: () => void, frames = 4): unknown =>
  requestAnimationFrame(() => (frames > 1 ? later(done, frames - 1) : done()));

/** Once per opened layer. Returns what ends it. */
export function showRefused(layer: HTMLElement): () => void {
  let end = () => {};
  const arm = () => {
    end();
    const armed = new AbortController();
    const { signal } = armed;
    const from = document.activeElement;
    const stood = new Map<HTMLElement, number>();
    const note = () => {
      for (const el of [layer, ...layer.querySelectorAll<HTMLElement>('*')])
        if (el.scrollTop || stood.has(el)) stood.set(el, el.scrollTop);
    };
    note();
    // a message that comes in above what is seen would have the browser scroll, as if the page did
    for (const el of stood.keys()) el.style.setProperty('overflow-anchor', 'none');
    let looking = false;
    const look = () => {
      if (looking || !refusedIn(layer)) return;
      looking = true;
      later(() => {
        if (signal.aborted) return;
        looking = false;
        const field = refusedIn(layer); // the last answer's may be gone: this one's is still to come
        if (!field || layer.matches('.is-closing')) return;
        end();
        show(field, layer);
      });
    };
    const scrolled = (e: Event) => {
      const el = e.target as HTMLElement;
      // told late, of a scroll before the press; or drawn back to its end, by a message that went
      const nobody =
        el.scrollTop === (stood.get(el) ?? 0) ||
        el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
      if (looking && !nobody) end();
    };
    const seen = new MutationObserver(look);
    const timer = setTimeout(() => end(), WAIT);
    end = () => {
      armed.abort();
      seen.disconnect();
      clearTimeout(timer);
      for (const el of stood.keys()) el.style.removeProperty('overflow-anchor');
    };
    seen.observe(layer, { subtree: true, childList: true, attributeFilter: ['aria-invalid'] });
    for (const next of ['pointerdown', 'wheel', 'keydown', 'input'])
      layer.addEventListener(next, end, { signal, capture: true });
    layer.addEventListener('scroll', scrolled, { signal, capture: true });
    // the message in the foot took room, and the field typed in was brought out from under it: no step of the page's
    document.addEventListener(MOVED, note, { signal });
    // back to where it was, as when a question over the layer closes, is no step
    layer.addEventListener('focusin', (e) => e.target !== from && end(), { signal });
    look();
  };
  const pressed = (e: Event) => {
    if (e.type === 'submit' || (e.target as Element).closest('[class*="__foot"] button')) arm();
  };
  layer.addEventListener('click', pressed, true);
  layer.addEventListener('submit', pressed, true);
  return () => {
    layer.removeEventListener('click', pressed, true);
    layer.removeEventListener('submit', pressed, true);
    end();
  };
}
