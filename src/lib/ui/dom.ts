/* dom.ts: the few words every behaviour is written with: find one element, find all, listen, and text made safe for
   markup. No DOM at import. */

/** An element as the topics use it: any HTML element, which may also carry a sample's own state (el._t, el.uiReady). */
export type El = HTMLElement & { [key: string]: any };

export const $ = <E extends Element = El>(s: string, r: ParentNode = document): E =>
  r.querySelector(s) as E;
export const $$ = <E extends Element = El>(s: string, r: ParentNode = document): E[] =>
  Array.from(r.querySelectorAll(s)) as E[];
export const on = (
  el: EventTarget,
  ev: string,
  fn: (e: any) => void,
  o?: boolean | AddEventListenerOptions,
): void => el.addEventListener(ev, fn, o);

/** What has the focus in the tree the element is in: in a shadow root the document knows only its host. */
export const focused = (el: Node): El | null =>
  (el.getRootNode() as Document | ShadowRoot).activeElement as El | null;

export const esc = (s: unknown): string =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!,
  );
