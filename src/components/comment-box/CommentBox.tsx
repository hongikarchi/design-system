import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/form.css';
import '../../lib/ui/topics/content.css';
import { askedName, matching, nobody, putName } from '../../lib/ui/mention';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { roomFor } from '../../lib/ui/uncut-list';
import { Button } from '../button/Button';

/** One who can be named. */
export interface CommentName {
  /** Told apart by this when two have one name. */
  id?: string;
  name: string;
  /** Beside the name, quiet: what they do. */
  note?: ReactNode;
  /** The face's content; by default the name's first letter. */
  avatar?: ReactNode;
}

/** 댓글 쓰는 칸 (Comment box): one line while it is not used; taken, it grows to three and shows its tools and its send
    button, and it grows with the text. It goes back to one line when it is left empty, with nothing attached. `@` opens the list of `names`,
    chosen with the arrows and Enter or with the pointer. Ctrl+Enter (⌘+Enter) sends.
    Registry: `comment-box` in src/lib/ui/topics/content.ts. */
export interface CommentBoxProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'defaultValue'
> {
  /** How it starts: `rest` is the one line; `open` is ready to write in, for a reply just asked for. `blocked` is for
      pictures: on a live screen give `blockedReason`. */
  state?: 'rest' | 'open' | 'blocked';
  /** What a screen reader calls the field. */
  label?: string;
  placeholder?: string;
  /** The text, when the page keeps it. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (text: string) => void;
  /** Sends the text, which may be empty when something is attached. The box empties itself; when a promise is
      returned it waits, and keeps the text if it fails. What was attached is the page's to clear. */
  onSend?: (text: string) => void | Promise<unknown>;
  /** A photo or a file is attached (shown by the page, picked with its `tools`): the box stays open and can be sent
      without text. */
  attached?: boolean;
  /** Why nothing can be sent now, in one line ("연결이 끊겨 보낼 수 없습니다"). While it is given the text stays and is
      written on, and neither the button nor the keys send it. */
  blockedReason?: ReactNode;
  /** With it there is a button that gives up, and Esc does the same: for a reply, or for changing what was written. */
  onCancel?: () => void;
  sendLabel?: string;
  cancelLabel?: string;
  /** Who can be named after `@`. */
  names?: CommentName[];
  /** What a screen reader calls the list of names. */
  namesLabel?: string;
  /** Said where the list would be when nobody can be chosen after the `@`: no name matches, or `names` is empty.
      Leave it out while the names are still being fetched. */
  noMatch?: ReactNode;
  /** At the start of the foot: Buttons with an icon only, size `s`. */
  tools?: ReactNode;
  /** Puts the keyboard in the field when it appears. */
  autoFocus?: boolean;
}

/** Whether a slot was filled: `offline && '…'` gives nothing when it is false. */
const given = (node: ReactNode): boolean =>
  node != null && typeof node !== 'boolean' && node !== '';

export function CommentBox({
  state = 'rest',
  label = '댓글',
  placeholder = '댓글 쓰기',
  value,
  defaultValue = '',
  onValueChange,
  onSend,
  onCancel,
  attached = false,
  blockedReason,
  sendLabel = '보내기',
  cancelLabel = '취소',
  names = [],
  namesLabel = '이름 고르기',
  noMatch,
  tools,
  autoFocus,
  className,
  onFocus,
  onBlur,
  ...rest
}: CommentBoxProps) {
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<number | null>(null);
  const [own, setOwn] = useState(defaultValue);
  const text = value ?? own;
  const [used, setUsed] = useState(state !== 'rest');
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const [room, setRoom] = useState({ above: false, height: Infinity });

  const open = used || text !== '' || attached;
  const why = given(blockedReason);
  const blocked = why || state === 'blocked';
  const sendable = text.trim() !== '' || attached;
  const found = asked === null ? [] : matching(names, asked);
  const listed = found.length > 0;
  const none = asked !== null && given(noMatch) && nobody(names, asked);

  const write = (next: string) => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };
  /** Whether a name is being asked for where the caret is. */
  const ask = () => {
    const el = field.current;
    if (!el) return;
    const q = el.selectionStart === el.selectionEnd ? askedName(el.value, el.selectionStart) : null;
    if (q !== asked) setAt(0);
    if (q !== null && asked === null) setRoom(roomFor(el, el.parentElement!));
    setAsked(q);
  };
  const choose = (name: CommentName) => {
    const el = field.current;
    if (!el) return;
    const put = putName(text, el.selectionStart, name.name);
    caret.current = put.caret;
    write(put.text);
    setAsked(null);
    el.focus();
  };
  // a name was put in the middle of the text: the caret goes after it, once the field has the new text
  useLayoutEffect(() => {
    if (caret.current === null) return;
    field.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  // the box grows while a name is asked for: with the text, and a moment late where movement is reduced
  const asking = asked !== null;
  useEffect(() => {
    const el = field.current;
    if (!asking || !el || typeof ResizeObserver === 'undefined') return;
    const box = el.parentElement!;
    const grown = new ResizeObserver(() => setRoom(roomFor(el, box)));
    grown.observe(box);
    return () => grown.disconnect();
  }, [asking]);

  const send = async () => {
    if (!sendable || blocked || busy || !onSend) return;
    setAsked(null);
    const answer = onSend(text.trim());
    if (answer) {
      setBusy(true);
      try {
        await answer;
      } catch {
        return; // the page says what went wrong; the text stays to be sent again
      } finally {
        setBusy(false);
      }
    }
    write('');
  };

  const place = {
    'data-side': room.above ? 'top' : undefined,
    style: Number.isFinite(room.height)
      ? { maxHeight: `min(12.5rem, ${room.height}px)` }
      : undefined,
  };

  const keys = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // a Korean syllable still being put together takes its own Enter and arrows
    if (e.nativeEvent.isComposing) return;
    if (listed && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setAt((at + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length);
    } else if (listed && (e.key === 'Enter' || e.key === 'Tab') && !e.ctrlKey && !e.metaKey) {
      choose(found[at]!);
    } else if ((listed || none) && e.key === 'Escape') {
      setAsked(null);
      e.stopPropagation(); // a panel or a dialog around it stays open
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      void send();
    } else if (e.key === 'Escape' && onCancel) {
      onCancel();
      e.stopPropagation();
    } else return;
    e.preventDefault();
  };

  return (
    <div
      className={cx('ui-comment-box', className)}
      {...dataProps({ state: !open ? 'rest' : blocked ? 'blocked' : 'open' })}
      onFocus={(e: FocusEvent<HTMLDivElement>) => {
        setUsed(true);
        onFocus?.(e);
      }}
      onBlur={(e: FocusEvent<HTMLDivElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          // Safari gives a pressed button no focus: folding now would take it from under the finger
          const pressed = e.currentTarget.querySelector<HTMLElement>(
            '.ui-comment-box__foot :enabled:active',
          );
          if (pressed) pressed.focus();
          else {
            setUsed(false);
            setAsked(null);
          }
        }
        onBlur?.(e);
      }}
      {...rest}
    >
      <textarea
        ref={field}
        rows={1}
        aria-label={label}
        aria-autocomplete={names.length > 0 ? 'list' : undefined}
        aria-controls={listed ? `${id}-names` : undefined}
        aria-activedescendant={listed ? `${id}-${at}` : undefined}
        placeholder={placeholder}
        value={text}
        // the page asked for it: a reply's box appears where 답글 was pressed
        autoFocus={autoFocus}
        readOnly={busy}
        onChange={(e) => {
          write(e.target.value);
          ask();
        }}
        onSelect={ask}
        onKeyDown={keys}
      />
      {/* always there, so what comes to stand in it is read out */}
      <div aria-live="polite">
        {why && (
          <span className="ui-help ui-comment-box__reason" id={`${id}-why`}>
            {uiIcon('alert', 's')}
            <span>{blockedReason}</span>
          </span>
        )}
        {none && (
          <div className="ui-float ui-comment-box__none" {...place}>
            {noMatch}
          </div>
        )}
      </div>
      <div className="ui-comment-box__foot">
        {tools}
        <span className="ui-comment-box__answers">
          {onCancel && (
            <Button variant="secondary" size="s" onClick={onCancel}>
              {cancelLabel}
            </Button>
          )}
          <Button
            variant="primary"
            size="s"
            title={`${sendLabel} (Ctrl+Enter)`}
            // blocked, it can still be reached, so the reason is read with it
            disabled={busy || (!blocked && !sendable)}
            aria-disabled={blocked || undefined}
            aria-describedby={why ? `${id}-why` : undefined}
            onClick={() => void send()}
          >
            {sendLabel}
          </Button>
        </span>
      </div>
      {listed && (
        <div
          className="ui-float"
          id={`${id}-names`}
          role="listbox"
          aria-label={namesLabel}
          {...place}
          // the keyboard stays in the field while a name is pressed
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
        >
          {found.map((n, i) => (
            <div
              key={n.id ?? n.name}
              id={`${id}-${i}`}
              className="ui-opt"
              role="option"
              aria-selected={i === at}
              ref={i === at ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : undefined}
              onClick={() => choose(n)}
            >
              <span className="ui-avatar" data-size="s" aria-hidden="true">
                {n.avatar ?? [...n.name][0]}
              </span>
              {n.name}
              {n.note != null && <span className="ui-comment-box__note">{n.note}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
