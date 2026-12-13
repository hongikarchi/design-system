import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/list-views.css';
import { cx, dataProps } from '../../lib/ui/react';

/** One card: its key and its words. */
export interface KanbanCard {
  id: string;
  title: ReactNode;
}

/** One lane (column): its key, its name (which also names the lane for a screen reader) and its cards. */
export interface KanbanLane {
  id: string;
  title: string;
  cards: KanbanCard[];
}

/** 칸반 보드 (Kanban board): one lane per state, cards that move between them. Registry: `kanban-board` in
    src/lib/ui/topics/list-views.ts. Pressing a card (or Enter and Space on it) moves it to the next lane, the last
    lane back to the first; a card can also be dragged onto a lane. The moved card keeps the focus. `className`,
    `ref` and the root's attributes go to the root. */
export interface KanbanBoardProps extends HTMLAttributes<HTMLDivElement> {
  /** A shown state, for pictures: `dragging` draws the first card as being dragged. */
  state?: 'default' | 'dragging';
  /** The lanes and their cards. Given, they are controlled (update them from `onMove`); left out, the board keeps
      its own, starting from `defaultLanes`. */
  lanes?: KanbanLane[];
  defaultLanes?: KanbanLane[];
  /** Called with the card moved and the lane it went to. */
  onMove?: (cardId: string, laneId: string) => void;
  ref?: Ref<HTMLDivElement>;
}

/** The lanes with one card taken from where it was and put at the end of lane `to`. */
const moved = (lanes: KanbanLane[], cardId: string, to: string): KanbanLane[] => {
  const card = lanes.flatMap((l) => l.cards).find((c) => c.id === cardId);
  if (!card) return lanes;
  return lanes.map((l) => ({
    ...l,
    cards: [...l.cards.filter((c) => c.id !== cardId), ...(l.id === to ? [card] : [])],
  }));
};

export function KanbanBoard({
  state = 'default',
  lanes,
  defaultLanes = [],
  onMove,
  className,
  ...rest
}: KanbanBoardProps) {
  const [own, setOwn] = useState(defaultLanes);
  const shown = lanes ?? own;
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  /* the last card moved rises into its lane (is-moved, list-views.css), as the registry's behaviour draws it; the
     card is drawn anew in its new lane, so a second move plays it again */
  const [last, setLast] = useState<string | null>(null);
  const cards = useRef(new Map<string, HTMLButtonElement>());
  const focusNext = useRef<string | null>(null);
  /* the moved card keeps the focus once it is drawn in its new lane */
  useEffect(() => {
    if (!focusNext.current) return;
    cards.current.get(focusNext.current)?.focus();
    focusNext.current = null;
  });
  const move = (cardId: string, laneId: string) => {
    if (lanes === undefined) setOwn((l) => moved(l, cardId, laneId));
    focusNext.current = cardId;
    setLast(cardId);
    onMove?.(cardId, laneId);
  };
  return (
    <div className={cx('ui-kanban-board', className)} {...dataProps({ state })} {...rest}>
      {shown.map((lane, li) => (
        <section
          key={lane.id}
          className="ui-kanban-board__lane"
          aria-label={lane.title}
          {...(over === lane.id ? { 'data-over': 'true' } : {})}
          onDragOver={(e: DragEvent<HTMLElement>) => {
            if (!dragged) return;
            e.preventDefault();
            setOver(lane.id);
          }}
          onDragLeave={() => setOver((o) => (o === lane.id ? null : o))}
          onDrop={(e: DragEvent<HTMLElement>) => {
            e.preventDefault();
            setOver(null);
            if (dragged) move(dragged, lane.id);
          }}
        >
          <h3 className="ui-kanban-board__head">
            {lane.title}
            <span>{lane.cards.length}</span>
          </h3>
          <div className="ui-kanban-board__cards">
            {lane.cards.map((c, ci) => (
              <button
                key={c.id}
                ref={(el) => {
                  if (el) cards.current.set(c.id, el);
                  else cards.current.delete(c.id);
                }}
                type="button"
                className={cx('ui-kanban-board__card', last === c.id && 'is-moved')}
                draggable="true"
                {...(dragged === c.id || (state === 'dragging' && li === 0 && ci === 0)
                  ? { 'data-state': 'dragging' }
                  : {})}
                onClick={() => move(c.id, shown[(li + 1) % shown.length]!.id)}
                onDragStart={(e: DragEvent<HTMLButtonElement>) => {
                  setDragged(c.id);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragEnd={() => {
                  setDragged(null);
                  setOver(null);
                }}
              >
                {c.title}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
