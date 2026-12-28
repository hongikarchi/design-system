import {
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/login.css';
import { markOff, wireMaskedValue } from '../../lib/ui/behaviours/login/masked-value';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** 가려진 값 (Masked value): a value that is seen only when it is asked for: its name, ten dots, 보기 and 복사.
    Registry: `masked-value` in src/lib/ui/topics/login.ts. One of two decides when it is seen:
    - the part, with `onAsk`: it asks for the value at every press, writes it into the page while it is shown, and takes
      it out again after `seconds`. The value is no prop and no state;
    - the page, without `onAsk`: the row shows `value` while the page gives one, and a press only calls `onPress`. For a
      value that comes after a fingerprint, or two rows that one press opens. Keep the value no longer than it is seen:
      what the page holds is the page's to forget. */
export interface MaskedValueProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onCopy'> {
  /** What the value is (출입문 번호). It does not say whose: where one row goes from record to record, give `record`. A
      long one goes on in a second line, and the value and the buttons keep their places beside it. */
  name: string;
  /** What a screen reader calls the value where another row on the page has the same `name` (관리자 비밀번호): the buttons
      are read with it (관리자 비밀번호 보기), and so is that the value came or went. It is not seen. Left out, `name`. */
  label?: string;
  /** With `onAsk`: whose value it is (the record's id). With another one the row starts anew: what was shown is gone, and
      what was asked for the record before is thrown away, also when it was to be copied. Needed where the same row can
      become another record's, as in a panel beside a list; not where every record has a row, or a `key`, of its own.
      Without `onAsk` it does nothing: there the page takes the `value` back before the row becomes another record's,
      and throws away what it asked for the record before. */
  record?: string | number;
  /** Gives the value, to show it or to copy it. Null leaves it masked; a refused promise says that it could not be
      had. Left out, the page decides (`value`, `onPress`). */
  onAsk?: (why: 'show' | 'copy') => string | null | Promise<string | null>;
  /** With `onAsk`: how long the value stays, in seconds. */
  seconds?: number;
  /** Without `onAsk`: the value, while it is to be seen; null, empty or left out, the row is masked and the value is out
      of the page. A screen reader is told when it comes and when it goes. */
  value?: string | null;
  /** Without `onAsk`: the page is on its way to the value: the dots are faint and no button answers but
      가리기. */
  waiting?: boolean;
  /** Without `onAsk`: called when 보기, 가리기 or 복사 is pressed. The part does nothing more: the page gives the
      `value`, takes it away, or copies it and says so (a toast). Copy with `navigator.clipboard.writeText(value)`
      itself, not with `copyText`, which puts the value into a hidden field where the clipboard refuses. Where it does
      refuse, say so (`error`, or a toast). */
  onPress?: (what: 'show' | 'hide' | 'copy') => void;
  /** `line`: in a cell of a table or a row of a list, which says the name already: no ground, the name only read out, an eye
      and a copy sign for the two buttons. */
  look?: 'box' | 'line';
  /** `false`: no 보기, for a value that is copied and never seen, or that another row's 보기 opens along. */
  reveal?: 'true' | 'false';
  /** `false`: no 복사. */
  copyable?: 'true' | 'false';
  /** It cannot be opened or copied now: the buttons are faint and a press does nothing. Written as aria-disabled="true",
      so the focus stays on the one that was pressed. A value that is seen can still be hidden. */
  disabled?: boolean;
  /** What the page puts under the row: the seconds left, a field that is filled in before the value opens. It is not
      read out when it changes, so seconds that count down are quiet: give them no `aria-live` and no `role="status"`. A
      field there has a name of its own (`label` of a TextField). Never the value itself, and no other MaskedValue: one in
      here does not work. */
  below?: ReactNode;
  /** Why it could not be opened or copied, under the row and what is `below` it; read out when it comes. */
  error?: ReactNode;
  /** What stands after the two buttons: a DropdownMenu with a Kebab. */
  children?: ReactNode;
}

const hasIt = (v: ReactNode) => v != null && v !== '' && v !== false;

/** A press on a button that is off: none, for what the row stands in either. */
const stop = (e: MouseEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

export function MaskedValue({
  name,
  label = name,
  record,
  onAsk,
  seconds = 20,
  value,
  waiting = false,
  onPress,
  look = 'box',
  reveal = 'true',
  copyable = 'true',
  disabled = false,
  below,
  error,
  children,
  className,
  ...rest
}: MaskedValueProps) {
  const root = useRef<HTMLDivElement>(null);
  const ask = useRef(onAsk);
  const byPage = !onAsk;
  const open = byPage && !!value;
  const busy = byPage && waiting;
  const under = hasIt(below);
  const wrong = hasIt(error);
  const [told, setTold] = useState({ open, words: '' });
  if (told.open !== open)
    setTold({ open, words: `${label} 값이 ${open ? '보입니다' : '가려졌습니다'}` });
  useLayoutEffect(() => {
    ask.current = onAsk;
  });
  // with onAsk the behaviour writes the state, the words of the buttons and the value itself, so React holds none of
  // them; it starts anew, masked, when the row becomes another value's: before that is drawn, so the old value is never
  // seen under the new name
  useLayoutEffect(
    () =>
      byPage
        ? undefined
        : wireMaskedValue(root.current!, { ask: (why) => ask.current!(why), seconds }),
    [byPage, record, name, label, seconds, reveal, copyable],
  );
  // with onAsk only the row itself says whether 가리기 stands there, which is never off
  useLayoutEffect(() => {
    if (!byPage) markOff(root.current!);
  }, [byPage, disabled]);
  const button = (
    hook: 'data-show' | 'data-copy',
    word: string,
    what: 'show' | 'hide' | 'copy',
  ) => (
    <button
      type="button"
      className="ui-button"
      {...dataProps({ variant: 'ghost', size: 's' })}
      {...{ [hook]: '' }}
      aria-disabled={(disabled && what !== 'hide') || undefined}
      {...(byPage && {
        'aria-busy': (busy && what !== 'hide') || undefined,
        onClick:
          disabled && what !== 'hide' ? stop : () => (!busy || what === 'hide') && onPress?.(what),
        // Enter held presses a button again and again, and each press may ask for a fingerprint: only the first counts
        onKeyDown: (e: KeyboardEvent) => e.repeat && e.key === 'Enter' && e.preventDefault(),
      })}
    >
      <span className="ui-vh">{`${label} `}</span>
      {look === 'line' && (
        <>
          {uiIcon(hook === 'data-show' ? 'eye' : 'copy')}
          {uiIcon(hook === 'data-show' ? 'eye-off' : 'check')}
        </>
      )}
      <span data-word="">{word}</span>
    </button>
  );
  return (
    <div
      ref={root}
      className={cx('ui-masked-value', className)}
      {...dataProps({
        reveal,
        look: look === 'line' ? look : undefined,
        copyable: copyable === 'false' ? copyable : undefined,
        state: open ? 'shown' : busy ? 'waiting' : 'masked',
        disabled: disabled ? 'true' : undefined,
        below: under ? 'true' : undefined,
        error: wrong ? 'true' : undefined,
      })}
      {...rest}
    >
      <span className="ui-masked-value__name">{name}</span>
      <span className="ui-masked-value__value">
        <span className="ui-masked-value__dots" aria-hidden="true">
          ••••••••••
        </span>
        <span className="ui-masked-value__said ui-vh">가려짐</span>
        <span className="ui-masked-value__text">{open ? value : null}</span>
        <span className="ui-masked-value__left" aria-hidden="true" />
      </span>
      <span className="ui-masked-value__tools">
        {reveal === 'true' && button('data-show', open ? '가리기' : '보기', open ? 'hide' : 'show')}
        {copyable === 'true' && button('data-copy', '복사', 'copy')}
        {children}
      </span>
      {under && <div className="ui-masked-value__below">{below}</div>}
      {wrong && (
        <p className="ui-masked-value__error" role="alert">
          {error}
        </p>
      )}
      <span className="ui-vh" role="status">
        {byPage ? told.words : null}
      </span>
    </div>
  );
}

/** Several masked values on one ground. */
export function MaskedValueGroup({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('ui-masked-value-group', className)} {...rest} />;
}
