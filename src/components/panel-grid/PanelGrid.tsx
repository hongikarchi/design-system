import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/layout.css';
import { panelSpans, type PanelWidths } from '../../lib/ui/panel-spans';
import { cx, dataProps } from '../../lib/ui/react';

/** 판 격자 (Panel grid): panels of different weight, the first the one to look at first. It measures the place it stands
    in, not the window: one column; from 40rem the first over the whole width and the others in pairs under it; from
    52rem the first at two thirds, the second beside it down to the foot and the others under the first. With `columns`
    they stand side by side, and their heads, contents and lower edges are level. Every child is one panel: a Box, a
    MonthView or a DetailPanelSection.
    Registry: `panel-grid` in src/lib/ui/topics/layout.ts. */
export interface PanelGridProps extends HTMLAttributes<HTMLDivElement> {
  /** How many of one weight stand in a row where there is the room; fewer in a narrow place. `2-1` and `1-2`: two a
      row, one at two thirds and one at one third; `7-5` and `5-7`: nearly equal. A list gives each row of two its own
      widths (`['7-5', '5-7', '2-1']`), and begins anew after its last. The widths belong to the places, not to the
      panels: where one is missing, those after it move up, and the last one left alone takes its row. Left out, the
      first one leads. */
  columns?: 3 | 4 | PanelWidths | PanelWidths[];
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
  const rows = Array.isArray(columns);
  return (
    <div
      className={cx('ui-panel-grid', className)}
      {...dataProps({
        columns: rows ? 'rows' : columns && String(columns),
        height: height === 'fill' ? height : undefined,
      })}
      {...rest}
    >
      <div
        className="ui-panel-grid__panels"
        style={rows ? (panelSpans(columns) as CSSProperties) : undefined}
      >
        {children}
      </div>
    </div>
  );
}
