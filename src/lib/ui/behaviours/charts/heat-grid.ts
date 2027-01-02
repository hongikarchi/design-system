/* heat-grid.ts: a `heat-grid` under the arrow keys and in a narrow place (heat-figure.ts). What a cell says stands in the
   browser's top layer while it shows, as the React Tooltip does, or the scrolling frame would cut it. */
import { on, type El } from '../../dom';
import { wireHeatGrid } from '../../heat-figure';

export function wireHeat(el: El): void {
  const frame = el.querySelector<HTMLElement>('.ui-heat-grid__frame');
  if (!frame) return;
  wireHeatGrid(frame);
  const lift = () => {
    frame.querySelectorAll<HTMLElement>('td > .ui-tooltip').forEach((tip) => {
      const cell = tip.parentElement!;
      if (!tip.showPopover || !cell.matches(':hover, :focus-within'))
        return tip.removeAttribute('popover'); // the browser closes it with that
      const box = cell.getBoundingClientRect();
      const zoom = tip.currentCSSZoom ?? 1;
      const [x, y] = [(box.left + box.width / 2) / zoom, box.top / zoom];
      tip.style.setProperty('--_at', `${y}px auto auto ${x}px`);
      tip.popover = 'manual';
      if (!tip.matches(':popover-open')) tip.showPopover();
    });
  };
  for (const kind of ['pointerover', 'pointerout', 'focusin', 'scroll']) on(frame, kind, lift);
  on(frame, 'focusout', () => requestAnimationFrame(lift));
}
