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
import '../../lib/ui/topics/form.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** One choice: a value, and what is shown for it (the value itself when left out). */
export type SelectOption = string | { value: string; label?: ReactNode };

/** 셀렉트 (Select): one of a fixed set, the list folded away. Registry: `select` in src/lib/ui/topics/form.ts.
    `className` and the root's attributes go to the root; the button is named by the label. */
export interface SelectProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'onChange' | 'defaultValue'
> {
  /** Whether the list is open. Given, it is controlled; left out, the select keeps its own state. */
  expanded?: 'false' | 'true';
  /** The first value of `expanded` when the select keeps its own state. */
  defaultExpanded?: 'false' | 'true';
  /** Called with the new value when the list opens or closes. */
  onExpandedChange?: (expanded: 'false' | 'true') => void;
  /** A shown state, for pictures; on a live screen hover and focus come from CSS. `disabled` disables the button. */
  state?: 'default' | 'hover' | 'focus' | 'disabled';
  /** The name above the field. */
  label?: ReactNode;
  /** The name where no label is shown (a select in a side column, in a bar): the button is read with it and with the
      chosen value. */
  'aria-label'?: string;
  /** The choices. */
  options: SelectOption[];
  /** The chosen value. Given, it is controlled; left out, the select keeps its own, from `defaultValue` or the first
      option. */
  value?: string;
  defaultValue?: string;
  /** Called with the value picked. */
  onChange?: (value: string) => void;
}

const valueOf = (o: SelectOption) => (typeof o === 'string' ? o : o.value);
const labelOf = (o: SelectOption) => (typeof o === 'string' ? o : (o.label ?? o.value));

export function Select({
  expanded,
  defaultExpanded = 'false',
  onExpandedChange,
  state = 'default',
  label,
  'aria-label': name,
  options,
  value,
  defaultValue,
  onChange,
  className,
  ...rest
}: SelectProps) {
  const [ownOpen, setOwnOpen] = useState(defaultExpanded);
  const [ownValue, setOwnValue] = useState(defaultValue ?? (options[0] && valueOf(options[0])));
  const open = expanded ?? ownOpen;
  const current = value ?? ownValue;
  const picked = options.find((o) => valueOf(o) === current);
  const id = useId();
  const named = label !== undefined || !!name;
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const setOpen = (next: 'false' | 'true', refocus = false) => {
    if (next === open) return;
    if (expanded === undefined) setOwnOpen(next);
    onExpandedChange?.(next);
    if (refocus) button.current?.focus();
  };
  const pick = (v: string) => {
    if (value === undefined) setOwnValue(v);
    onChange?.(v);
    setOpen('false', true);
  };
  const items = () => [...(list.current?.querySelectorAll<HTMLElement>('[role=option]') ?? [])];

  // on opening, focus the chosen option; a press outside closes
  useEffect(() => {
    if (open !== 'true') return;
    const all = items();
    (all.find((o) => o.getAttribute('aria-selected') === 'true') ?? all[0])?.focus();
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen('false');
    };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
    // setOpen reads the latest props on each render; the effect runs again only when the list opens or closes
  }, [open]);

  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const all = items();
    const i = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      all[(to + all.length) % all.length]?.focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const v = (document.activeElement as HTMLElement | null)?.dataset.value;
      if (v !== undefined) pick(v);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setOpen('false', true);
    } else if (e.key === 'Tab') setOpen('false');
  };

  return (
    <div
      ref={root}
      className={cx('ui-select', className)}
      {...dataProps({ expanded: open, state })}
      {...rest}
    >
      {label !== undefined && (
        <span className="ui-label" id={`${id}-label`}>
          {label}
        </span>
      )}
      {label === undefined && name && (
        <span id={`${id}-label`} hidden>
          {name}
        </span>
      )}
      <div className="ui-select__box">
        <button
          ref={button}
          type="button"
          className="ui-input ui-select__button"
          aria-haspopup="listbox"
          aria-expanded={open === 'true'}
          aria-labelledby={named ? `${id}-label ${id}-value` : undefined}
          disabled={state === 'disabled'}
          onClick={() => setOpen(open === 'true' ? 'false' : 'true')}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen('true');
            } else if (e.key === 'Escape' && open === 'true') {
              e.stopPropagation();
              setOpen('false');
            }
          }}
        >
          <span className="ui-select__value" id={`${id}-value`}>
            {picked !== undefined ? labelOf(picked) : current}
          </span>
          {uiIcon('chevron-down')}
        </button>
        <ul
          ref={list}
          className="ui-float"
          role="listbox"
          hidden={open !== 'true'}
          aria-labelledby={named ? `${id}-label` : undefined}
          onKeyDown={onListKey}
        >
          {options.map((o) => (
            <li
              key={valueOf(o)}
              className="ui-opt"
              role="option"
              tabIndex={-1}
              aria-selected={valueOf(o) === current}
              data-value={valueOf(o)}
              onClick={() => pick(valueOf(o))}
            >
              {labelOf(o)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
