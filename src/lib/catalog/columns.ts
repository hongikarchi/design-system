/* columns.ts: how wide the two columns beside the cards are, and the edges that change it. */
import { UI, type El } from '../ui/ui';
import { UNSEEN } from './read-values';
import { zoomNotes } from './zoom-notes';

const { $$ } = UI;

/* how wide the two columns can be made, in pixels, and what always stays for the cards between them: one whole card
   and the bar over it */
export const WIDTHS = { side: { min: 200, max: 480 }, insp: { min: 280, max: 640 } };
const MIDDLE = 340;

type Column = keyof typeof WIDTHS;
const WIDTH_KEY = 'ui-system.columns';

/* A column is as wide as its role (screen/side, screen/aside) until a person drags its edge; that width is kept in
   this browser, and Home gives the role's back. A window too narrow for both takes from the right one first; the
   width asked for returns with the room. */
export const pageColumns = (app: El) => {
  /* the program's own roles are read from it */
  const own = document.createElement('i');
  own.style.cssText = UNSEEN;
  document.body.append(own);

  let asked: Partial<Record<Column, number>> = {};
  try {
    const kept = JSON.parse(localStorage.getItem(WIDTH_KEY) || '{}');
    (['side', 'insp'] as const).forEach((w) => {
      if (Number.isFinite(kept?.[w])) asked[w] = kept[w];
    });
  } catch (e) {
    asked = {};
  }
  const within = (w: Column, v: number) =>
    Math.round(Math.max(WIDTHS[w].min, Math.min(WIDTHS[w].max, v)));
  const edges = () => $$('.edge', app);
  const columnWidths = (): Record<Column, number> => {
    own.style.width = 'var(--screen-rail)';
    const rail = parseFloat(getComputedStyle(own).width);
    const role = (w: Column) => {
      own.style.width = `var(--screen-${w === 'side' ? 'side' : 'aside'})`;
      return parseFloat(getComputedStyle(own).width);
    };
    const side = asked.side ?? role('side'),
      insp = asked.insp ?? role('insp');
    own.style.width = '';
    const shown = (w: Column) =>
      !app.classList.contains('no-' + w) && !(w === 'insp' && app.classList.contains('no-aside'));
    const room = innerWidth - rail - MIDDLE;
    const over = (shown('side') ? side : 0) + (shown('insp') ? insp : 0) - room;
    if (over <= 0) return { side, insp };
    const fromInsp = shown('insp') ? Math.min(over, Math.max(0, insp - WIDTHS.insp.min)) : 0;
    return {
      side: shown('side') ? Math.max(WIDTHS.side.min, side - (over - fromInsp)) : side,
      insp: insp - fromInsp,
    };
  };
  const fitColumns = () => {
    const now = columnWidths();
    edges().forEach((d) => {
      const w = d.dataset.edge as Column;
      app.style.setProperty(`--_${w}-w`, `${now[w]}px`);
      d.setAttribute('aria-valuenow', String(Math.round(now[w])));
    });
  };
  const wireEdges = () =>
    edges().forEach((d) => {
      const w = d.dataset.edge as Column,
        way = w === 'side' ? 1 : -1;
      const set = (v: number) => {
        asked[w] = within(w, v);
        fitColumns();
      };
      UI.divider(d, {
        now: () => columnWidths()[w],
        set,
        perPixel: () => way,
        step: 16 * way,
        home: () => {
          delete asked[w];
          fitColumns();
        },
        end: () => set(WIDTHS[w].max),
        done: () => {
          /* what the window had no room for is not kept */
          if (asked[w] !== undefined) asked[w] = within(w, columnWidths()[w]);
          try {
            localStorage.setItem(WIDTH_KEY, JSON.stringify(asked));
          } catch (e) {
            /* private mode */
          }
          zoomNotes();
          UI.lay?.refit();
        },
      });
    });

  return { fitColumns, wireEdges };
};
