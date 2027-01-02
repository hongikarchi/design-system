import type { CSSProperties, HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { flowFigure, flowTable, type FlowGiven } from '../../lib/ui/flow-figure';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

/** 단계 흐름 그래프 (Step flow): at which of two to ten steps people are lost (applied, got a place, paid). The body is as
    thick as the count at each step, and the share that went on stands between two steps. A first step more than ten
    times as large as all after it is broken: a torn gap, and the true scale from there on. It runs down in a narrow
    place and across in a wide one. A step with `apart` begins anew: no body and no share lead to it. Each step says its count, its share of the step before and of the first one on hover,
    on focus and on a tap; the arrow keys go through them. Registry: `step-flow` in src/lib/ui/topics/charts.ts. */
export interface StepFlowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'>, FlowGiven {
  /** Who goes through the steps, for a screen reader (수업을 신청해서 끝까지 들은 사람). */
  label: string;
  /** `auto`: across where there is room for it, otherwise down. `vertical`: down also in a wide place, for a small card. */
  orientation?: 'auto' | 'vertical';
  /** `s`: lower rows, or a lower plot where it runs across, for a small card. */
  size?: 'm' | 's';
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
  /** `table`: the same figures as a table, with both shares. */
  view?: 'chart' | 'table';
}

const styleOf = (vars: Record<string, number | string>) => vars as CSSProperties;

export function StepFlow({
  label,
  steps,
  unit,
  markWeakest,
  digits,
  orientation,
  size,
  height,
  view = 'chart',
  className,
  style,
  onKeyDown,
  ...rest
}: StepFlowProps) {
  const root = useOneStop();
  const fill = height === 'fill' ? height : undefined;
  if (view === 'table')
    return (
      <div
        className={cx('ui-step-flow', className)}
        {...dataProps({ height: fill, view })}
        style={style}
        {...rest}
      >
        <FigureTable label={label} {...flowTable({ steps, unit, digits })} />
      </div>
    );
  const { steps: drawn, pieces, vars } = flowFigure({ steps, unit, markWeakest, digits });
  return (
    <div
      ref={root}
      className={cx('ui-step-flow', className)}
      {...dataProps({
        height: fill,
        orientation: orientation === 'vertical' ? orientation : undefined,
        size: size === 's' ? size : undefined,
      })}
      style={{ ...styleOf({ '--_n': drawn.length, ...vars }), ...style }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...rest}
    >
      <div className="ui-step-flow__place">
        <div className="ui-step-flow__body">
          <div className="ui-step-flow__plot" aria-hidden="true">
            {pieces
              .filter((b) => !b.apart)
              .map((b) => (
                <svg
                  key={b.key}
                  className="ui-step-flow__piece"
                  {...dataProps({ unknown: b.unknown ? 'true' : undefined })}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={styleOf({ '--_i': b.key })}
                >
                  <g>
                    <path className="ui-step-flow__shape" d={b.shape} />
                    <path className="ui-step-flow__edge" d={b.edges} />
                    {b.tear && <path className="ui-step-flow__tear" d={b.tear} />}
                    {b.tear && <path className="ui-step-flow__gap" d={b.tear} />}
                  </g>
                </svg>
              ))}
            {drawn.map(
              (s) =>
                s.thick !== null && (
                  <i
                    key={s.key}
                    className="ui-step-flow__bar"
                    {...dataProps({
                      unmeasured: s.unmeasured ? 'true' : undefined,
                      category: s.category && String(s.category),
                    })}
                    style={styleOf({ '--_i': s.key, '--_thick': s.thick })}
                  />
                ),
            )}
            {pieces.map(
              (b) =>
                b.share && (
                  <span
                    key={b.key}
                    className="ui-step-flow__share"
                    {...dataProps({
                      weakest: b.lowest && 'true',
                      own: b.own ? 'true' : undefined,
                      apart: b.apart ? 'true' : undefined,
                    })}
                    style={styleOf({ '--_i': b.key })}
                  >
                    {b.lowest && <small>{b.lowest}</small>}
                    <span>{b.share}</span>
                  </span>
                ),
            )}
          </div>
          <ol aria-label={label}>
            {drawn.map((s) => (
              <li key={s.key}>
                <span
                  className="ui-step-flow__step ui-tooltip-anchor"
                  role="img"
                  aria-label={s.words}
                  tabIndex={s.key ? -1 : 0}
                >
                  <span className="ui-step-flow__words">
                    <span className="ui-step-flow__name">{s.name}</span>
                    <span
                      className="ui-step-flow__count"
                      {...dataProps({ unknown: s.unknown ? 'true' : undefined })}
                    >
                      {s.count}
                    </span>
                  </span>
                  <Tooltip>{s.tip}</Tooltip>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
