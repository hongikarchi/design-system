/* command-palette.ts: typing filters the commands, the arrows move, Enter runs. As a <dialog> it closes first and runs
   the command once it is gone; it is a layer (layer.ts), and the page opens it */
import { $, $$, esc, on, type El } from '../../dom';
import { icon } from '../../icons';
import { closeLayer } from '../../layer';
import { markMatches } from './match';

/** A row of the palette. Those of one group stand together under its name. */
export interface Command {
  /** Which one it is, where two may have the same words. Kept on the row as data-id. */
  id?: string;
  group: string;
  label: string;
  /** The name of an icon of icons.ts. */
  glyph: string;
  /** The keys that run it without the palette; '' for none. */
  keys: string;
  /** Kept on the row as data-said. */
  said: string;
}

/** Not all of a group is here: it is still looked for, or it could not be. */
export interface CommandStatus {
  group: string;
  status: 'searching' | 'failed';
  /** The words of its line; by default 찾는 중 and 찾지 못했습니다. */
  text?: string;
  /** The line of one that could not be found is a row that ends in 다시 시도: wireCommandPalette's onRetry is told. */
  retry?: boolean;
}

/** The rows of the list as markup, with what was typed in bold; `id` is the list's own. A group in `waiting` ends with a
    line that says so, also when nothing of it was found. */
export function commandRows(
  found: Command[],
  q: string,
  id: string,
  waiting: CommandStatus[] = [],
): string {
  let retries = 0;
  const headOf = (name: string) =>
    `<p class="ui-command-palette__group" role="presentation">${esc(name)}</p>`;
  const lineOf = (name: string) =>
    waiting
      .filter((w) => w.group === name)
      .map(({ status, text = status === 'failed' ? '찾지 못했습니다' : '찾는 중', retry }) =>
        retry && status === 'failed'
          ? `<div class="ui-opt ui-command-palette__status" role="option" id="${id}-retry-${retries}" aria-label="${esc(`${name}: ${text}, 다시 시도`)}" aria-selected="${!found.length && !retries}" data-active="${!found.length && !retries++}" data-status="failed" data-retry="">${icon('alert')}<span>${esc(text)}</span><span class="ui-command-palette__end">다시 시도</span></div>`
          : `<p class="ui-command-palette__status" role="presentation" data-status="${status}">${icon(status === 'failed' ? 'alert' : 'loader')}${esc(text)}</p>`,
      )
      .join('');
  const empty = [...new Set(waiting.map((w) => w.group))]
    .filter((name) => !found.some((c) => c.group === name))
    .map((name) => headOf(name) + lineOf(name))
    .join('');
  if (!found.length && empty) return empty;
  if (!found.length) return `<p class="ui-command-palette__none">맞는 명령이 없습니다</p>`;
  let group = '';
  const rows = found
    .map((c, n) => {
      const head = c.group !== group ? headOf(c.group) : '';
      group = c.group;
      return (
        head +
        `<div class="ui-opt" role="option" id="${id}-${n}" aria-selected="${n === 0}" data-active="${n === 0}" data-said="${esc(c.said)}"${c.id === undefined ? '' : ` data-id="${esc(c.id)}"`}>${icon(c.glyph)}<span>${markMatches(c.label, q, 'bold')}</span>${c.keys ? `<kbd>${esc(c.keys)}</kbd>` : ''}</div>` +
        (found[n + 1]?.group === c.group ? '' : lineOf(c.group))
      );
    })
    .join('');
  return rows + empty;
}

export function wireCommandPalette(
  el: El,
  {
    find,
    onRun,
    onRetry,
  }: {
    /** The commands for the words in the field, from the start in place of the rows of the HTML. Left out, the rows stay
        as they are, for a page that writes them itself, when the field says input or later: one that asks elsewhere
        writes them with commandRows, and again as more is found. The row the arrows marked stays marked by its data-id. */
    find?: (q: string) => Command[];
    /** Called with the row that was run: the page does what it stands for, by its data-id or its
        data-said. Left out, nothing follows. */
    onRun?: (row: El) => void;
    /** Called with the name of the group to look for again, from its line written with `retry`. The palette stays open:
        the page writes the rows with the group as searching, and again when it is done. */
    onRetry?: (group: string) => void;
  } = {},
): void {
  const input = $('input', el),
    list = $('[role=listbox]', el),
    dlg = el.matches('dialog') ? el : null;
  let at = 0,
    none = false, // no row is marked: a group is looked for again
    held: string | undefined, // the row the arrows marked, or the line that was taken to look again
    ran: El | undefined;
  /* what the list says of a group is said to a screen reader too, from a place of its own: a list holds rows only */
  const said = $('[role=status]', el) ?? document.createElement('p');
  if (!said.isConnected || !el.contains(said)) {
    said.className = 'ui-vh';
    said.setAttribute('role', 'status');
    el.append(said);
  }
  /** The name of the group a row or a line stands in. */
  const groupOf = (x: Element): string => {
    const named = x.closest('[role=group]')?.getAttribute('aria-label');
    if (named) return named;
    let head: Element | null = x;
    while (head && !head.matches('.ui-command-palette__group')) head = head.previousElementSibling;
    return head?.textContent ?? '';
  };
  const isRetry = (x: El) => 'retry' in x.dataset;
  const say = () => {
    const lines = $$('.ui-command-palette__status', list).map(
      (x) => `${groupOf(x)}: ${(isRetry(x) ? $('span', x) : x).textContent}`,
    );
    if (said.textContent !== lines.join(', ')) said.textContent = lines.join(', ');
  };
  const opts = () => $$('[role=option]', list);
  const keyOf = (x?: El) =>
    x && (isRetry(x) ? `retry ${groupOf(x)}` : x.dataset.id && `item ${x.dataset.id}`);
  /** The one marked at first: the first thing found, else the first line that can be taken. */
  const first = () =>
    Math.max(
      opts().findIndex((x) => !isRetry(x)),
      0,
    );
  const point = (i: number) => {
    const o = opts();
    none = false;
    if (!o.length) return input.removeAttribute('aria-activedescendant');
    at = (i + o.length) % o.length;
    o.forEach((x, n) => {
      x.setAttribute('aria-selected', String(n === at));
      x.dataset.active = String(n === at);
    });
    input.setAttribute('aria-activedescendant', o[at]!.id);
    o[at]!.scrollIntoView({ block: 'nearest' });
  };
  const unmark = () => {
    none = true;
    for (const x of opts()) {
      x.setAttribute('aria-selected', 'false');
      x.dataset.active = 'false';
    }
    input.removeAttribute('aria-activedescendant');
  };
  const rows = () => {
    if (find) list.innerHTML = commandRows(find(input.value), input.value, list.id);
  };
  const draw = () => {
    held = undefined;
    if (!find) return point(first());
    rows();
    at = 0;
    const top = opts()[0];
    top
      ? input.setAttribute('aria-activedescendant', top.id)
      : input.removeAttribute('aria-activedescendant');
  };
  const run = (o: El | undefined) => {
    if (!o) return;
    if (isRetry(o)) {
      point(opts().indexOf(o));
      held = keyOf(o);
      onRetry?.(groupOf(o));
    } else if (dlg) {
      ran = o;
      closeLayer(dlg as unknown as HTMLDialogElement);
    } else onRun?.(o);
  };
  on(input, 'input', draw);
  on(el, 'keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      // with nothing marked, from where the mark was: the row that stands there now is the next one down
      point(e.key === 'ArrowUp' ? at - 1 : none ? at : at + 1);
      held = keyOf(opts()[at]);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!none) run(opts()[at]);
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
  say();
  // rows the page writes, now or once they have come: the first is marked, as over rows of find, or the one held
  if (!find)
    new MutationObserver(() => {
      const o = opts();
      const same = held === undefined || keyOf(o[at]) === held;
      const kept = same ? -1 : o.findIndex((x) => keyOf(x) === held);
      const again = !same && held!.startsWith('retry ') ? held!.slice(6) : undefined;
      if (kept >= 0) point(kept);
      else if (again === undefined)
        point(o[at]?.dataset.active === 'true' || (held !== undefined && same) ? at : first());
      // looked for again: nothing is marked till it is done, so a second Enter runs nothing else; then its first row
      else if ($$('[data-status=searching]', list).some((x) => groupOf(x) === again)) unmark();
      else {
        const found = o.findIndex((x) => groupOf(x) === again);
        point(found < 0 ? first() : found);
      }
      say();
    }).observe(list, { childList: true, subtree: true });
}
