import type { CSSProperties } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/indicators.css';
import type { noteFigure } from '../../lib/ui/time-notes';
import { Tooltip } from '../tooltip/Tooltip';

type Notes = { notes: ReturnType<typeof noteFigure> };

/** The numbered marks in the plot of a `line-chart` or `stacked-areas` (time-notes.ts). Each says its words on hover, on
    focus and on a tap. */
export function NoteMarks({ notes }: Notes) {
  if (!notes.length) return null;
  return (
    <div className="ui-line-chart__marks" role="group" aria-label="번호 표시">
      {notes.map((n, i) => (
        <span key={i} style={{ '--_x': n.x, '--_place': n.place } as CSSProperties}>
          <i />
          <b className="ui-tooltip-anchor" role="img" aria-label={n.said} tabIndex={i ? -1 : 0}>
            {n.number}
            <Tooltip>{n.tip}</Tooltip>
          </b>
          <em aria-hidden="true">{n.words}</em>
        </span>
      ))}
    </div>
  );
}

/** Their words under the chart: seen where they do not fit beside the numbers, and always there for a screen reader. */
export function NoteList({ notes }: Notes) {
  if (!notes.length) return null;
  return (
    <ol className="ui-line-chart__notes" aria-label="표시한 일">
      {notes.map((n, i) => (
        <li key={i}>
          <b aria-hidden="true">{n.number}</b>
          <span>
            {n.words} <small>{n.date}</small>
          </span>
        </li>
      ))}
    </ol>
  );
}
