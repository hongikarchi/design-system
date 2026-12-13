import {
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/list-views.css';
import { cx, dataProps } from '../../lib/ui/react';

/** One card: its key, its words, how it opens, and its action corner. */
export interface KanbanCard {
  id: string;
  title: ReactNode;
  /** Where the card leads: its open control is a link (`<a>`, which also takes `target` and `rel`). */
  href?: string;
  target?: string;
  rel?: string;
  /** Called when the card is pressed (Enter and Space too), before the board's `onOpen`. */
  onOpen?: () => void;
  /** The card's action corner, beside its open control and never inside it: a button part given whole (a `Kebab`
      as the trigger of a `DropdownMenu`, an icon-only ghost `Button`). */
  action?: ReactNode;
  /** Names the card for a screen reader when its `title` is not words alone. */
  'aria-label'?: string;
}

/** One lane (column): its key, its name (which also names the lane for a screen reader) and its cards. */
export interface KanbanLane {
  id: string;
  title: string;
  cards: KanbanCard[];
}

/** 칸반 보드 (Kanban board): one lane per state, cards that move between them. Registry: `kanban-board` in
    src/lib/ui/topics/list-views.ts.

    A press on a card (or Enter and Space on it) opens it: its `href`, its `onOpen`, the board's `onOpen`. It never
    moves the card. A card moves by being dragged onto a lane, or with Shift and the left or right arrow on it, one
    lane at a time; each card is described by a hidden hint that says so, the move is read out in a polite line, and
    the moved card keeps the focus. A menu in a card's `action` (move to a lane, or set a state without moving) works
    through controlled `lanes`: update them from the menu and from `onMove`. `className`, `ref` and the root's
    attributes go to the root. */
export interface KanbanBoardProps extends HTMLAttributes<HTMLDivElement> {
  /** A shown state, for pictures: `dragging` draws the first card as being dragged. */
  state?: 'default' | 'dragging';
  /** The lanes and their cards. Given, they are controlled (update them from `onMove`); left out, the board keeps
      its own, starting from `defaultLanes`. */
  lanes?: KanbanLane[];
  defaultLanes?: KanbanLane[];
  /** Called with the card moved and the lane it went to. */
  onMove?: (cardId: string, laneId: string) => void;
  /** Called with the card pressed, after the card's own `onOpen`. */
  onOpen?: (cardId: string) => void;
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
  onOpen,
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
  const [said, setSaid] = useState('');
  const hint = useId();
  const opens = useRef(new Map<string, HTMLElement>());
  const focusNext = useRef<string | null>(null);
  /* the moved card's open control keeps the focus once it is drawn in its new lane */
  useEffect(() => {
    if (!focusNext.current) return;
    opens.current.get(focusNext.current)?.focus();
    focusNext.current = null;
  });
  const move = (card: KanbanCard, lane: KanbanLane) => {
    if (lanes === undefined) setOwn((l) => moved(l, card.id, lane.id));
    focusNext.current = card.id;
    setLast(card.id);
    setSaid(
      `${card['aria-label'] ?? (typeof card.title === 'string' ? card.title : '카드')}: ${lane.title}(으)로 옮김`,
    );
    onMove?.(card.id, lane.id);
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
            /* the card is drawn anew in its lane, so the dragend of the one taken away never comes */
            setDragged(null);
            const card = dragged && shown.flatMap((l) => l.cards).find((c) => c.id === dragged);
            if (card) move(card, lane);
          }}
        >
          <h3 className="ui-kanban-board__head">
            {lane.title}
            <span>{lane.cards.length}</span>
          </h3>
          <div className="ui-kanban-board__cards">
            {lane.cards.map((c, ci) => {
              const open = {
                ref: (el: HTMLElement | null) => {
                  if (el) opens.current.set(c.id, el);
                  else opens.current.delete(c.id);
                },
                className: 'ui-kanban-board__open',
                draggable: false,
                'aria-label': c['aria-label'],
                'aria-describedby': hint,
                'aria-keyshortcuts': 'Shift+ArrowLeft Shift+ArrowRight',
                onClick: () => {
                  c.onOpen?.();
                  onOpen?.(c.id);
                },
                onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
                  if (!e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
                  const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
                  if (!step) return;
                  e.preventDefault();
                  const to = shown[li + step];
                  if (to) move(c, to);
                },
                children: c.title,
              };
              return (
                <div
                  key={c.id}
                  className={cx('ui-kanban-board__card', last === c.id && 'is-moved')}
                  draggable="true"
                  {...(dragged === c.id || (state === 'dragging' && li === 0 && ci === 0)
                    ? { 'data-state': 'dragging' }
                    : {})}
                  onDragStart={(e: DragEvent<HTMLDivElement>) => {
                    setDragged(c.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => {
                    setDragged(null);
                    setOver(null);
                  }}
                >
                  {c.href !== undefined ? (
                    <a {...open} href={c.href} target={c.target} rel={c.rel} />
                  ) : (
                    <button type="button" {...open} />
                  )}
                  {c.action != null && <span className="ui-kanban-board__action">{c.action}</span>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <p className="ui-vh" id={hint}>
        Shift와 왼쪽, 오른쪽 화살표로 칸을 옮깁니다.
      </p>
      <p className="ui-vh" aria-live="polite">
        {said}
      </p>
    </div>
  );
}
