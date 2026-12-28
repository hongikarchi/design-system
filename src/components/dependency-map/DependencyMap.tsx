import { useMemo, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/list-views.css';
import {
  after,
  before,
  chainOf,
  corner,
  linePath,
  mapPlaces,
  mapSize,
  type DependencyLink,
  type MapPlace,
} from '../../lib/ui/dependency';
import { cx, dataProps, uiIcon, type Category } from '../../lib/ui/react';

export type { DependencyLink, MapPlace };

/** One thing on the map. */
export interface DependencyNode {
  id: string;
  title: string;
  /** The category it belongs to, by its number: a thing that waits for nothing wears its face. */
  category?: Category;
  /** Before the title, on the line over it: a `StatusTag` with `look="sign"`, the category's `Tag`, a number. */
  lead?: ReactNode;
  /** Its place, where the map's own is not wanted: a column from the left and a row from the top. */
  place?: MapPlace;
}

/** 관계도 (Dependency map): what has to be done before what. The things stand in columns, those to finish first on the left,
    joined by lines with an arrow. One that waits for nothing wears its category's face, so what can be started now is
    seen at once; one that waits is white and says for how many. A press on one keeps its whole chain, before and
    after, and pales the rest; a second press gives the map back. Registry: `dependency-map` in
    src/lib/ui/topics/list-views.ts; the places are worked out in src/lib/ui/dependency.ts.
    It is as large as it needs and scrolls in the place it stands in. */
export interface DependencyMapProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  nodes: DependencyNode[];
  /** Each `from` is done before its `to`. */
  links: DependencyLink[];
  /** The one whose chain is kept. Given, it is controlled (`null` for none); left out, the map keeps its own. */
  selected?: string | null;
  defaultSelected?: string | null;
  onSelectedChange?: (id: string | null) => void;
  /** What one of the things is called in 앞 업무 2건: 업무, 작업, 도면. */
  word?: string;
}

const rem = (n: number) => `${n / 16}rem`;

export function DependencyMap({
  nodes,
  links,
  selected,
  defaultSelected = null,
  onSelectedChange,
  word = '작업',
  className,
  ...rest
}: DependencyMapProps) {
  const [own, setOwn] = useState(defaultSelected);
  const chosen = selected === undefined ? own : selected;
  const { places, size, drawn } = useMemo(() => {
    const all = mapPlaces(
      nodes.map((n) => n.id),
      links,
    );
    for (const n of nodes) if (n.place) all.set(n.id, n.place);
    return {
      places: all,
      size: mapSize(all.values()),
      // a line runs to the right only: one that closes a circle is not drawn
      drawn: links.filter((l) => (all.get(l.from)?.col ?? 0) < (all.get(l.to)?.col ?? 0)),
    };
  }, [nodes, links]);
  const chain = chosen != null && places.has(chosen) ? chainOf(drawn, chosen) : null;
  const look = (on: boolean) => (chain ? { 'data-chain': on ? 'in' : 'out' } : {});
  return (
    <div className={cx('ui-dependency-map', className)} {...rest}>
      <div
        className="ui-dependency-map__field"
        style={{ width: rem(size.w), height: rem(size.h) } as CSSProperties}
      >
        <svg
          className="ui-dependency-map__lines"
          viewBox={`0 0 ${size.w} ${size.h}`}
          aria-hidden="true"
        >
          {drawn.map((l) => {
            const p = linePath(places.get(l.from)!, places.get(l.to)!);
            return (
              <g key={`${l.from} ${l.to}`} {...look(!!chain?.has(l.from) && chain.has(l.to))}>
                <path className="ui-dependency-map__line" d={p.line} />
                <path className="ui-dependency-map__arrow" d={p.arrow} />
              </g>
            );
          })}
        </svg>
        {nodes.map((n) => {
          const c = corner(places.get(n.id)!);
          const waits = before(drawn, n.id).length;
          const next = after(drawn, n.id).length;
          return (
            <button
              key={n.id}
              type="button"
              className="ui-dependency-map__node"
              {...dataProps({
                category: n.category == null ? undefined : String(n.category),
                ready: waits ? undefined : '',
              })}
              {...look(!!chain?.has(n.id))}
              aria-pressed={n.id === chosen}
              style={{ left: rem(c.x), top: rem(c.y) }}
              onClick={() => {
                const to = n.id === chosen ? null : n.id;
                if (selected === undefined) setOwn(to);
                onSelectedChange?.(to);
              }}
            >
              <span className="ui-dependency-map__head">
                {n.lead}
                {waits > 0 ? (
                  <span className="ui-dependency-map__waits">
                    {uiIcon('hourglass')}
                    {`앞 ${word} ${waits}건`}
                  </span>
                ) : (
                  next > 0 && (
                    <span className="ui-dependency-map__waits">{`뒤 ${word} ${next}건`}</span>
                  )
                )}
              </span>
              <span className="ui-dependency-map__title">{n.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
