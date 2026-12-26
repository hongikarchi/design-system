/* zoom-notes.ts: the size a drawing is shown at, in its cell and in the inspector's preview. */
import { UI } from '../ui/ui';

const { $$ } = UI;

/* A drawing cell shows its part alone on its paper, at its true size (1 mm = 3.7795 px) and centred: the sheet's
   view is widened to the cell, so only paper is added round it. A view larger than the cell is fitted whole.
   The preview's note says how large its fitted sheet really is. Both run again when the size changes. */
export const zoomNotes = (scope: ParentNode = document) => {
  $$<SVGSVGElement>('.cell[data-system="drawing"] .cell__stage > svg.draw-sheet', scope).forEach(
    (svg) => {
      /* with nothing under the part, it is centred on what is drawn; else on the view, which holds the lines under it */
      const own = svg.dataset.view || svg.getAttribute('viewBox')!,
        b = svg.querySelector(':scope > svg.draw-ground') ? null : svg.getBBox(),
        [x, y, w, h] = (
          b && b.width ? [b.x - 2, b.y - 2, b.width + 4, b.height + 4] : own.split(' ').map(Number)
        ) as [number, number, number, number],
        r = svg.getBoundingClientRect(),
        [cw, ch] = [r.width / 3.7795, r.height / 3.7795];
      svg.setAttribute(
        'viewBox',
        !r.width || w > cw || h > ch ? own : `${x - (cw - w) / 2} ${y - (ch - h) / 2} ${cw} ${ch}`,
      );
    },
  );
  $$('[data-zoom-note]', scope).forEach((n) => {
    const svg = n.parentElement!.querySelector<SVGSVGElement>('svg.draw-sheet'),
      r = svg && svg.getBoundingClientRect(),
      vb = svg && svg.viewBox.baseVal;
    if (!r || !r.width || !vb || !vb.width) return;
    const z = Math.min(r.width / vb.width, r.height / vb.height) / 3.7795;
    n.textContent = '×' + Math.round(z * 10) / 10;
    n.title = `화면에서 실제 크기의 ${Math.round(z * 10) / 10}배`;
  });
};
