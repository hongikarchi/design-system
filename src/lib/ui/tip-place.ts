/* tip-place.ts: the tooltip of a chart's mark stays inside the chart's own width: one that would reach over an edge is
   moved back, its arrow stays at the mark, and a long one takes more lines. The React Tooltip asks for it while it shows,
   and behaviours.ts for plain HTML. */
import type { El } from './dom';

const CHARTS =
  '.ui-before-after, .ui-column-chart, .ui-count-dots, .ui-dot-map, .ui-dot-rows, .ui-heat-grid, .ui-line-chart, .ui-mini-chart, .ui-rank-bars, .ui-seat-squares, .ui-share-rings, .ui-share-tiles, .ui-slope-chart, .ui-split-bar, .ui-stacked-areas, .ui-step-flow, .ui-swing-bars, .ui-waterfall-chart';
/* narrower than this, a small picture in a tile, the words have the window's width */
const LEAST = 160;
/* how far the arrow stays from the corners of the box */
const CORNER = 10;

export function keepTip(anchor: Element): void {
  const tip = anchor.querySelector<El>(':scope > .ui-tooltip');
  const chart = anchor.closest(CHARTS)?.getBoundingClientRect();
  if (!tip || !chart) return;
  const wide = document.documentElement.clientWidth;
  const [from, to] =
    chart.width < LEAST ? [4, wide - 4] : [Math.max(0, chart.left), Math.min(wide, chart.right)];
  const zoom = tip.currentCSSZoom ?? 1;
  tip.style.setProperty('--_most', `${(to - from) / zoom}px`);
  const box = tip.getBoundingClientRect();
  const now = (parseFloat(tip.style.getPropertyValue('--_shift')) || 0) * zoom;
  const left = box.left - now;
  const shift = Math.max(from, Math.min(left, to - box.width)) - left;
  if (Math.abs(shift - now) < 0.1) return;
  const room = Math.max(0, box.width / 2 - CORNER * zoom);
  tip.style.setProperty('--_shift', `${shift / zoom}px`);
  tip.style.setProperty('--_arrow', `${Math.max(-room, Math.min(-shift, room)) / zoom}px`);
}
