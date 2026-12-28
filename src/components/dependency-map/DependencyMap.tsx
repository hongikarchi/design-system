import {
  useMemo,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/list-views.css';
import {
  after,
  before,
  chainOf,
  corner,
  mapOf,
  mapStep,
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
  /** How many it waits for, where the links do not say it: one of them is not on the map, or is done already. `0`: it
      can be started now. Left out, the map counts the lines that end at it. */
  waits?: number;
}

/** 관계도 (Dependency map): what has to be done before what. The things stand in columns, those to finish first on the left,
    joined by lines with an arrow. One that waits for nothing wears its category's face, so what can be started now is
    seen at once; one that waits is white and says for how many. A press on one keeps its whole chain, before and
    after, and pales the rest; a second press gives the map back. Registry: `dependency-map` in
    src/lib/ui/topics/list-views.ts; the places are worked out in src/lib/ui/dependency.ts.
    It is as large as it needs and scrolls in the place it stands in. Tab enters it once, on the thing last there (at
    first the chosen one, or the first); the arrows go from one to the next, up and down in a column. */
export interface DependencyMapProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  nodes: DependencyNode[];
  /** Each `from` is done before its `to`. */
  links: DependencyLink[];
  /** Draws and counts the links that close a circle too: things that wait on each other say so and name each other, and
      the lines between them are dashed. Left out, the link that closes a circle is not drawn and not counted. */
  circles?: boolean;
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
  circles = false,
  selected,
  defaultSelected = null,
  onSelectedChange,
  word = '작업',
  className,
  onKeyDown,
  ...rest
}: DependencyMapProps) {
  const [own, setOwn] = useState(defaultSelected);
  const chosen = selected === undefined ? own : selected;
  const [last, setLast] = useState<string>();
  const { places, lines, rings, side, w, h } = useMemo(
    () =>
      mapOf(
        nodes.map((n) => n.id),
        links,
        { own: new Map(nodes.flatMap((n) => (n.place ? [[n.id, n.place]] : []))), circles },
      ),
    [nodes, links, circles],
  );
  const entry = [last, chosen].find((id) => id != null && places.has(id)) ?? nodes[0]?.id;
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('.ui-dependency-map__node')];
    const here = nodes[all.indexOf(e.target as HTMLElement)];
    const to = here && mapStep(places, here.id, e.key);
    if (to === undefined) return;
    e.preventDefault();
    all[nodes.findIndex((n) => n.id === to)]?.focus();
  };
  const chain = chosen != null && places.has(chosen) ? chainOf(lines, chosen) : null;
  const look = (on: boolean) => (chain ? { 'data-chain': on ? 'in' : 'out' } : {});
  return (
    <div className={cx('ui-dependency-map', className)} onKeyDown={keys} {...rest}>
      <div
        className="ui-dependency-map__field"
        style={{ width: rem(w), height: rem(h) } as CSSProperties}
      >
        <svg
          className="ui-dependency-map__lines"
          viewBox={`${-side} 0 ${w} ${h}`}
          aria-hidden="true"
        >
          {lines.map((l) => (
            <g
              key={`${l.from} ${l.to}`}
              {...dataProps({ circle: l.circle ? '' : undefined })}
              {...look(!!chain?.has(l.from) && chain.has(l.to))}
            >
              <path className="ui-dependency-map__line" d={l.line} />
              <path className="ui-dependency-map__arrow" d={l.arrow} />
            </g>
          ))}
        </svg>
        {nodes.map((n) => {
          const c = corner(places.get(n.id)!);
          const waits = n.waits ?? before(lines, n.id).length;
          const next = after(lines, n.id).length;
          const ring = rings.get(n.id)!;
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
              tabIndex={n.id === entry ? 0 : -1}
              style={{ left: rem(c.x + side), top: rem(c.y) }}
              onFocus={() => setLast(n.id)}
              onClick={() => {
                setLast(n.id); // Safari gives a pressed button no focus
                const to = n.id === chosen ? null : n.id;
                if (selected === undefined) setOwn(to);
                onSelectedChange?.(to);
              }}
            >
              <span className="ui-dependency-map__head">
                {n.lead}
                {waits > 0 && ring.length > 0 ? (
                  <span className="ui-dependency-map__waits">
                    {uiIcon('refresh')}
                    서로 기다림
                    <span className="ui-vh">
                      {`: ${nodes
                        .filter((o) => ring.includes(o.id))
                        .map((o) => o.title)
                        .join(', ')}. 앞 ${word} ${waits}건. `}
                    </span>
                  </span>
                ) : waits > 0 ? (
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
