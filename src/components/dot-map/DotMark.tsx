import type { CSSProperties } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import type { DotNote } from '../../lib/ui/dot-figure';
import type { mapFigure } from '../../lib/ui/map-figure';
import { dataProps } from '../../lib/ui/react';
import { Tooltip } from '../tooltip/Tooltip';

type Dot = Pick<
  ReturnType<typeof mapFigure>['dots'][number],
  'words' | 'tip' | 'side' | 'size' | 'stop' | 'dx' | 'dy'
> & { mark?: boolean; faded?: boolean; unsure?: boolean; category?: string };

/** One dot of a `dot-map` or of `before-after`, with what it says; `place` is where it stands, as variables. */
export function DotMark({ dot, place }: { dot: Dot; place: Record<string, number | string> }) {
  return (
    <li>
      <span
        className="ui-dot-map__dot ui-tooltip-anchor"
        {...dataProps({
          size: dot.size === 'one' ? undefined : dot.size,
          mark: dot.mark ? 'true' : undefined,
          faded: dot.faded ? 'true' : undefined,
          unsure: dot.unsure ? 'true' : undefined,
          category: dot.category,
        })}
        role="img"
        aria-label={dot.words}
        tabIndex={dot.stop ? 0 : -1}
        style={{ ...place, '--_dx': dot.dx, '--_dy': dot.dy } as CSSProperties}
      >
        <Tooltip side={dot.side}>{dot.tip}</Tooltip>
      </span>
    </li>
  );
}

/** What the kinds of dots mean, and what is not known and so not drawn. */
export function DotNotes({ sizes = [], missing }: { sizes?: DotNote[]; missing?: string }) {
  return (
    <>
      {sizes.length > 0 && (
        <ul className="ui-dot-map__sizes" aria-label="점의 뜻">
          {sizes.map((s) => (
            <li key={s.words}>
              {s.size !== 'name' && (
                <i
                  {...dataProps({ size: s.size === 'one' ? undefined : s.size })}
                  style={s.d ? ({ '--_d': s.d } as CSSProperties) : undefined}
                />
              )}
              {s.words}
            </li>
          ))}
        </ul>
      )}
      {missing && <p className="ui-dot-map__missing">{missing}</p>}
    </>
  );
}
