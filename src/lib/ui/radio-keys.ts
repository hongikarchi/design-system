/* radio-keys.ts: the arrows on a radio button that only move the focus among its group (`arrows=move`), for the registry
   and the React Radio. The browser's own arrows choose at every press, which a menu that acts on the choice cannot
   have; Space chooses, as it does without this. No DOM at import. */

/** The parts of a key event it reads; a DOM KeyboardEvent and a React one both fit. */
interface RadioKey {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  currentTarget: EventTarget | null;
  preventDefault(): void;
}

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** For the keydown of a radio's input: an arrow goes to the next or the last radio of the same name, round the ends. */
export function moveAmongRadios(e: RadioKey): void {
  const step = STEP[e.key];
  if (!step || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
  const input = e.currentTarget as HTMLInputElement;
  const group = [
    ...(input.getRootNode() as ParentNode).querySelectorAll<HTMLInputElement>('input[type=radio]'),
  ].filter(
    (x) => x === input || (x.name && x.name === input.name && x.form === input.form && !x.disabled),
  );
  e.preventDefault();
  group[(group.indexOf(input) + step + group.length) % group.length]!.focus();
}
