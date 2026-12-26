/* command-palette.ts: typing filters the commands, the arrows move, Enter runs. As a <dialog> it closes first and runs
   the command once it is gone; it is a layer (layer.ts), and the page opens it */
import { $, $$, esc, on, type El } from '../../dom';
import { icon } from '../../icons';
import { closeLayer } from '../../layer';
import { markMatches } from './match';

/** A row of the palette. Those of one group stand together under its name. */
export interface Command {
  group: string;
  label: string;
  /** The name of an icon of icons.ts. */
  glyph: string;
  /** The keys that run it without the palette; '' for none. */
  keys: string;
  /** Kept on the row as data-said. */
  said: string;
}

/** The rows of the list as markup, with what was typed in bold; `id` is the list's own. */
export function commandRows(found: Command[], q: string, id: string): string {
  if (!found.length) return `<p class="ui-command-palette__none">맞는 명령이 없습니다</p>`;
  let group = '';
  return found
    .map((c, n) => {
      const head =
        c.group !== group
          ? `<p class="ui-command-palette__group" role="presentation">${esc(c.group)}</p>`
          : '';
      group = c.group;
      return (
        head +
        `<div class="ui-opt" role="option" id="${id}-${n}" aria-selected="${n === 0}" data-active="${n === 0}" data-said="${esc(c.said)}">${icon(c.glyph)}<span>${markMatches(c.label, q, 'bold')}</span>${c.keys ? `<kbd>${esc(c.keys)}</kbd>` : ''}</div>`
      );
    })
    .join('');
}

export function wireCommandPalette(
  el: El,
  {
    find,
    onRun,
  }: {
    /** The commands for the words in the field, from the start in place of the rows of the HTML. Left out, the rows stay
        as they are, for a page that writes them itself, when the field says input or later. */
    find?: (q: string) => Command[];
    /** Called with the row that was run: the page does what it stands for. Left out, nothing follows. */
    onRun?: (row: El) => void;
  } = {},
): void {
  const input = $('input', el),
    list = $('[role=listbox]', el),
    dlg = el.matches('dialog') ? el : null;
  let at = 0,
    ran: El | undefined;
  const opts = () => $$('[role=option]', list);
  const point = (i: number) => {
    const o = opts();
    if (!o.length) return input.removeAttribute('aria-activedescendant');
    at = (i + o.length) % o.length;
    o.forEach((x, n) => {
      x.setAttribute('aria-selected', String(n === at));
      x.dataset.active = String(n === at);
    });
    input.setAttribute('aria-activedescendant', o[at]!.id);
    o[at]!.scrollIntoView({ block: 'nearest' });
  };
  const rows = () => {
    if (find) list.innerHTML = commandRows(find(input.value), input.value, list.id);
  };
  const draw = () => {
    if (!find) return point(0);
    rows();
    at = 0;
    const first = opts()[0];
    first
      ? input.setAttribute('aria-activedescendant', first.id)
      : input.removeAttribute('aria-activedescendant');
  };
  const run = (o: El | undefined) => {
    if (!o) return;
    if (dlg) {
      ran = o;
      closeLayer(dlg as unknown as HTMLDialogElement);
    } else onRun?.(o);
  };
  on(input, 'input', draw);
  on(el, 'keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      point(at + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(opts()[at]);
    }
  });
  on(list, 'pointerdown', (e) => e.preventDefault());
  on(list, 'click', (e) => run(e.target.closest('[role=option]')));
  if (dlg)
    on(dlg, 'close', () => {
      input.value = '';
      draw();
      if (ran) {
        const row = ran;
        ran = undefined;
        onRun?.(row);
      }
    });
  rows();
  // rows the page writes, now or once they have come: the first is marked, as over rows of find
  if (!find)
    new MutationObserver(() => point(opts()[at]?.dataset.active === 'true' ? at : 0)).observe(
      list,
      { childList: true, subtree: true },
    );
}
