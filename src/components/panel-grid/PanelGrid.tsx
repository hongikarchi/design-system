import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/layout.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 판 격자 (Panel grid): panels of different weight, the first the one to look at first. It measures the place it stands
    in, not the window: one column; from 40rem the first over the whole width and the others in pairs under it; from
    52rem the first at two thirds, the second beside it down to the foot and the others under the first. With `columns`
    they stand side by side, and their heads, contents and lower edges are level. Every child is one panel: a Box, a
    MonthView or a DetailPanelSection.
    Registry: `panel-grid` in src/lib/ui/topics/layout.ts. */
export interface PanelGridProps extends HTMLAttributes<HTMLDivElement> {
  /** How many of one weight stand in a row where there is the room; fewer in a narrow place. `2-1` and `1-2`: two a
      row, one at two thirds and one at one third. Left out, the first one leads. */
  columns?: 2 | 3 | 4 | '2-1' | '1-2';
  /** How high it is: as its panels need, or (`fill`) at least what is left of the column it stands in, which the first
      panel takes (a chart or a month with `height="fill"` grows with it). In one column nothing is stretched. The
      column is a flex one that has a height: a SplitPane, an AppFrame's screen. */
  height?: 'content' | 'fill';
  /** The panels, in the order of their weight. */
  children?: ReactNode;
}

export function PanelGrid({
  columns,
  height = 'content',
  children,
  className,
  ...rest
}: PanelGridProps) {
  return (
    <div
      className={cx('ui-panel-grid', className)}
      {...dataProps({
        columns: columns && String(columns),
        height: height === 'fill' ? height : undefined,
      })}
      {...rest}
    >
      <div className="ui-panel-grid__panels">{children}</div>
    </div>
  );
}
