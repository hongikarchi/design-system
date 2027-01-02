import type { FigureRows } from '../../lib/ui/figures';
import { Table, TableCell, TableHead, TableRow } from './Table';

const linked = (words: string, href?: string) =>
  href === undefined ? (
    words
  ) : (
    <a className="ui-link" href={href}>
      {words}
    </a>
  );

/** The figures of a chart as a table (figures.ts, tableFigure): what `line-chart` and `column-chart` hold with
    `view="table"`, and `heat-grid`, whose many columns scroll under the names of its rows (`pin`). It is one stop of the
    Tab key, so it can be scrolled and read without a mouse. */
export function FigureTable({
  label,
  heads,
  rows,
  pin,
}: FigureRows & { label: string; pin?: 'first' }) {
  return (
    <Table
      density="compact"
      frame="none"
      pin={pin}
      tabIndex={0}
      aria-label={label}
      headerRow={heads.map((h, i) => (
        <TableHead key={h} plain num={i > 0}>
          {h}
        </TableHead>
      ))}
    >
      {rows.map((r) => (
        <TableRow key={r.name}>
          <TableCell header>{linked(r.name, r.href)}</TableCell>
          {r.cells.map((c, i) => (
            <TableCell key={i} num wrap={c.long}>
              {linked(c.words, c.href)}
            </TableCell>
          ))}
        </TableRow>
      ))}
    </Table>
  );
}
