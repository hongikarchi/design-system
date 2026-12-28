import {
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/form.css';
import '../../lib/ui/topics/search.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** 검색창 (Search bar): a name typed to find it in a list. Registry: `search-bar` in src/lib/ui/topics/search.ts.
    The root wraps the input: `className`, `ref`, handlers, `aria-*`, `value` and `placeholder` go to the input. */
export interface SearchBarProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'size' | 'value' | 'defaultValue'
> {
  /** A shown state, for pictures; on a live screen hover, focus and the typed text come from the input. `disabled`
      also disables the input. */
  state?: 'default' | 'hover' | 'focus' | 'filled' | 'disabled';
  shape?: 'box' | 'pill';
  /** What was typed. Given, the field is controlled; left out, it keeps its own from `defaultValue`. */
  value?: string;
  defaultValue?: string;
  /** Called when the clear button empties the field; a controlled field sets its value to '' here. Escape empties it
      too, and that comes to `onChange`, as if it had been typed. */
  onClear?: () => void;
  /** How many matched, shown at the end of the field (for example "3건"). Left out, nothing is shown. */
  resultCount?: ReactNode;
  /** The root is a search landmark (role="search"); turn it off when the page already has one. */
  landmark?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function SearchBar({
  state = 'default',
  shape = 'box',
  value,
  defaultValue = '',
  onClear,
  onChange,
  onKeyDown,
  resultCount,
  landmark = true,
  placeholder = '찾기',
  disabled,
  ref,
  'aria-label': ariaLabel,
  className,
  ...rest
}: SearchBarProps) {
  const [own, setOwn] = useState(defaultValue);
  const text = value ?? own;
  const input = useRef<HTMLInputElement | null>(null);
  const off = disabled || state === 'disabled';
  return (
    <div
      className="ui-search-bar"
      {...dataProps({ state: off ? 'disabled' : state, shape })}
      role={landmark ? 'search' : undefined}
    >
      {uiIcon('search')}
      <input
        ref={(el) => {
          input.current = el;
          if (typeof ref === 'function') ref(el);
          else if (ref) ref.current = el;
        }}
        className={cx('ui-input', className)}
        type="search"
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        autoComplete="off"
        spellCheck={false}
        value={text}
        disabled={off}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (value === undefined) setOwn(e.target.value);
          onChange?.(e);
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          const field = e.currentTarget;
          if (e.key !== 'Escape' || e.defaultPrevented) return;
          // the composition's own while a syllable is composed; Safari tells it by the code alone
          if (e.nativeEvent.isComposing || e.keyCode === 229) return e.stopPropagation();
          if (!field.value || field.readOnly) return;
          e.preventDefault(); // some browsers empty the field themselves, some do not
          e.stopPropagation();
          field.setRangeText('', 0, field.value.length, 'end'); // React overlooks what is set through `value`
          field.dispatchEvent(new Event('input', { bubbles: true }));
        }}
        {...rest}
      />
      <output className="ui-search-bar__count">{resultCount}</output>
      <button
        type="button"
        className="ui-search-bar__clear"
        aria-label="지우기"
        hidden={!text || off}
        onClick={() => {
          if (value === undefined) setOwn('');
          onClear?.();
          input.current?.focus();
        }}
      >
        {uiIcon('close', 's')}
      </button>
    </div>
  );
}
