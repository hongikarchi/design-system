/* one-stop.ts: one stop of the Tab key in a React chart, also when its marks change after the arrow keys moved the stop
   (`moveMark`, figures.ts). No DOM at import. */
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { holdStops } from './figures';

/** The ref of a chart, or of a part of it that holds all its marks. */
export function useOneStop<T extends HTMLElement = HTMLDivElement>(): RefObject<T | null> {
  const chart = useRef<T>(null);
  useLayoutEffect(() => {
    if (chart.current) holdStops(chart.current);
  });
  return chart;
}
