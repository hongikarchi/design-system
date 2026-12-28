/* press-keeps.ts: a field whose text is selected as it gets the focus (`copy-link`, `date-field`), under a press. The
   press that brings the focus keeps all of it selected; so does, as in Chrome, the first tap on one that had it already.
   The next places the caret. Shared by the plain parts and the React components: each hands its events on. */

type Press = { currentTarget: EventTarget | null; preventDefault(): void };
type Pointer = Press & { pointerType: string };

/** What the four events of such a field do. One for a part whose fields get the focus one from another. `byMouse`: the
    first press of a mouse on a field that had the focus keeps the selection too, while all of it is selected. */
export function pressKeeps(byMouse = false) {
  let pressed: EventTarget | null = null;
  let keep = false;
  let mouse = false;
  return {
    pointerDown(e: Pointer) {
      const field = e.currentTarget as HTMLInputElement;
      const all = byMouse && field.selectionEnd! - field.selectionStart! === field.value.length;
      keep = !field.matches(':focus') || (pressed !== field && (e.pointerType === 'touch' || all));
      pressed = field;
      mouse = e.pointerType === 'mouse';
    },
    /** A mouse that moves as it presses would select a part or drag the text away, and the end of a press puts the caret
        where it was: Safari's after a finger, every browser's where a press before had put one. */
    mouseDown(e: Press) {
      if (!keep || !mouse) return;
      e.preventDefault();
      (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    },
    mouseUp(e: Press) {
      if (keep) e.preventDefault();
    },
    blur(e: Press) {
      if (pressed === e.currentTarget) pressed = null;
    },
  };
}
