/* split-view.ts: the divider gives the narrow pane its width, 16px a step; the tabs of the bar (data-tabs-place=beside)
   scroll where there is no room for them, and are top tabs, wired on their own */
import { wireDivider } from '../../divider';
import { $, type El } from '../../dom';
import { wireTabsRow } from '../../tabs-row';

export function wireSplitView(el: El): void {
  const tabs = $('.ui-split-view__tabs', el);
  if (tabs && el.dataset.tabsPlace === 'beside') wireTabsRow(tabs);
  const d = $('.ui-split-view__divider', el);
  if (!d) return;
  const end = el.dataset.narrow === 'end',
    way = end ? -1 : 1,
    least = +d.getAttribute('aria-valuemin')!,
    most = +d.getAttribute('aria-valuemax')!,
    own = +d.getAttribute('aria-valuenow')!;
  const set = (v: number) => {
    v = Math.round(Math.max(least, Math.min(most, v)));
    el.style.setProperty('--_width', v + 'px');
    d.setAttribute('aria-valuenow', String(v));
  };
  wireDivider(d, {
    now: () =>
      $(`:scope > [data-side="${end ? 'end' : 'start'}"]`, el).getBoundingClientRect().width,
    set,
    perPixel: () => way,
    step: 16 * way,
    home: () => set(own),
    end: () => set(most),
  });
}
