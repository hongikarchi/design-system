import {
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/search.css';
import { closeLayer, openLayer } from '../../lib/ui/layer';
import { cx, dataProps, uiCountWords, uiIcon } from '../../lib/ui/react';

/** One thing found. */
export interface CommandItem {
  id: string;
  label: string;
  /** Before the words: an `Icon`; in the large size also a `StatusTag` with `look="sign"` and a `Tag`. */
  lead?: ReactNode;
  /** A second line under the label, one line long. Large size only. */
  note?: string;
  /** What ends the row: a `DueDate`, a kind in a word. */
  end?: ReactNode;
  /** The keys that do it without the palette. */
  keys?: string;
}
/** What is found of one kind, under its name. */
export interface CommandGroup {
  label: string;
  /** How many there are, where not all are listed; the length of `items` in the large size when left out. */
  count?: number;
  items: CommandItem[];
  /** Not all of this kind is here: it is still looked for, or it could not be. A line under its rows says so, also when
      it has none, and the count is left out unless given. */
  status?: 'searching' | 'failed';
  /** The words of that line; by default 찾는 중 and 찾지 못했습니다. */
  statusText?: string;
}

/** 커맨드 팔레트 (Command palette): a field over the whole screen that finds and does. The page finds: it is told the
    words with `onQueryChange` and gives the `groups` for them. The first row is the one Enter takes; the arrows move,
    Escape and a press outside close. Rows are told apart by their id, not by their words: the row the arrows marked stays
    marked when more are found around it. Size `l` is a search over everything a program holds, whose rows have a sign, a
    tag, two lines and an end. Registry: `command-palette` in src/lib/ui/topics/search.ts. */
export interface CommandPaletteProps extends Omit<
  HTMLAttributes<HTMLDialogElement>,
  'onClose' | 'children'
> {
  size?: 'm' | 'l';
  open?: boolean;
  /** Called by Escape, a press outside and before `onRun`. */
  onClose?: () => void;
  /** The words in the field. Given, it is controlled; left out, the field keeps its own and is empty when opened anew. */
  query?: string;
  onQueryChange?: (query: string) => void;
  groups: CommandGroup[];
  /** Called with the id of the row pressed or taken with Enter. */
  onRun?: (id: string) => void;
  /** What the field is for: its placeholder, and its name for a screen reader. */
  placeholder?: string;
  /** What stands in the list when nothing is found. */
  none?: ReactNode;
}

const statusWords = (g: CommandGroup) =>
  g.statusText ?? (g.status === 'failed' ? '찾지 못했습니다' : '찾는 중');

/** The text with every place the words match in the match highlight. */
const marked = (text: string, query: string, type: 'bold' | 'mark'): ReactNode => {
  const q = query.trim().toLowerCase();
  if (!q) return text;
  const out: ReactNode[] = [];
  const low = text.toLowerCase();
  let at = 0;
  for (let i = low.indexOf(q); i >= 0; i = low.indexOf(q, at)) {
    out.push(
      text.slice(at, i),
      <mark key={i} className="ui-match-highlight" data-type={type}>
        {text.slice(i, i + q.length)}
      </mark>,
    );
    at = i + q.length;
  }
  return [...out, text.slice(at)];
};

export function CommandPalette({
  size = 'm',
  open = false,
  onClose,
  query,
  onQueryChange,
  groups,
  onRun,
  placeholder = '할 일 찾기',
  none = '찾은 것이 없습니다',
  className,
  onKeyDown,
  onClick,
  ...rest
}: CommandPaletteProps) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [own, setOwn] = useState('');
  /* where the mark is; with an id once the arrows have moved it */
  const [at, setAt] = useState<{ n: number; id?: string }>({ n: 0 });
  const words = query ?? own;
  const large = size === 'l';
  const items = groups.flatMap((g) => g.items);
  const kept =
    at.id === undefined || items[at.n]?.id === at.id ? -1 : items.findIndex((c) => c.id === at.id);
  const here = kept >= 0 ? kept : Math.min(at.n, items.length - 1);
  const waiting = groups.filter((g) => g.status);
  useEffect(() => {
    if (!open) return closeLayer(box.current);
    setOwn('');
    setAt({ n: 0 });
    openLayer(box.current);
  }, [open]);
  useEffect(() => {
    box.current?.querySelector(`[data-active="true"]`)?.scrollIntoView({ block: 'nearest' });
  }, [here, words]);
  const run = (item?: CommandItem) => {
    if (!item) return;
    onClose?.();
    onRun?.(item.id);
  };
  const keys = (e: KeyboardEvent<HTMLDialogElement>) => {
    onKeyDown?.(e);
    // the Enter that ends a Korean syllable is not the one that takes a row
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step && items.length) {
      e.preventDefault();
      const to = (here + step + items.length) % items.length;
      setAt({ n: to, id: items[to]!.id });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(items[here]);
    }
  };
  let n = -1;
  return (
    <dialog
      ref={box}
      className={cx('ui-command-palette ui-layer', className)}
      {...dataProps({ size: large ? size : undefined })}
      aria-label={placeholder}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onKeyDown={keys}
      onClick={(e) => {
        onClick?.(e);
        const b = e.currentTarget.getBoundingClientRect();
        const out =
          e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom;
        if (e.target === e.currentTarget && out) onClose?.();
      }}
      {...rest}
    >
      <div className="ui-command-palette__field">
        {uiIcon('search')}
        <input
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={items.length ? `${id}-${here}` : undefined}
          aria-label={placeholder}
          placeholder={placeholder}
          value={words}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setAt({ n: 0 });
            if (query === undefined) setOwn(e.target.value);
            onQueryChange?.(e.target.value);
          }}
        />
        <kbd>Esc</kbd>
      </div>
      <div
        className="ui-command-palette__list"
        id={id}
        role="listbox"
        aria-label={placeholder}
        // a press on a row leaves the field its focus
        onMouseDown={(e) => e.preventDefault()}
      >
        {!items.length && !waiting.length && <p className="ui-command-palette__none">{none}</p>}
        {groups.map(
          (g) =>
            (g.items.length > 0 || g.status) && (
              <div key={g.label} role="group" aria-label={g.label}>
                <p className="ui-command-palette__group" role="presentation">
                  {g.label}
                  {((large && !g.status) || g.count !== undefined) && (
                    <span className="ui-command-palette__count">
                      {uiCountWords(g.count ?? g.items.length)}
                    </span>
                  )}
                </p>
                {g.items.map((c) => {
                  n += 1;
                  const label = marked(c.label, words, large ? 'mark' : 'bold');
                  return (
                    <div
                      key={c.id}
                      className="ui-opt"
                      role="option"
                      id={`${id}-${n}`}
                      aria-selected={n === here}
                      data-active={n === here}
                      onClick={() => run(c)}
                    >
                      {c.lead}
                      {large ? (
                        <span className="ui-command-palette__text">
                          <b>{label}</b>
                          {c.note && (
                            <span className="ui-command-palette__note">
                              {marked(c.note, words, 'mark')}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span>{label}</span>
                      )}
                      {c.end != null && <span className="ui-command-palette__end">{c.end}</span>}
                      {c.keys && <kbd>{c.keys}</kbd>}
                    </div>
                  );
                })}
                {g.status && (
                  <p
                    className="ui-command-palette__status"
                    role="presentation"
                    {...dataProps({ status: g.status })}
                  >
                    {uiIcon(g.status === 'failed' ? 'alert' : 'loader')}
                    {statusWords(g)}
                  </p>
                )}
              </div>
            ),
        )}
      </div>
      {!large && (
        <div className="ui-command-palette__foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd>이동
          </span>
          <span>
            <kbd>Enter</kbd>실행
          </span>
        </div>
      )}
      <p className="ui-vh" role="status">
        {waiting.map((g) => `${g.label}: ${statusWords(g)}`).join(', ')}
      </p>
    </dialog>
  );
}
