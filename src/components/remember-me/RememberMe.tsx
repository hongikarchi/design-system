import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/form.css';
import '../../lib/ui/topics/login.css';
import { dataProps } from '../../lib/ui/react';

/** 로그인 유지 (Remember me): whether a person stays signed in. Registry: `remember-me` in
    src/lib/ui/topics/login.ts. `className`, `ref`, handlers and `aria-*` go to the checkbox. */
export interface RememberMeProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'children'
> {
  /** The input's own: given, the checkbox is controlled; left out, it keeps its own state from `defaultChecked`. */
  checked?: boolean;
  /** A shown state, for pictures; on a live screen focus comes from CSS. `disabled` also disables the input. */
  state?: 'default' | 'focus' | 'disabled';
  /** What the choice means (이 기기에서 30일 동안 유지됩니다), under its name: the product's own fact. Say what holds
      now, for the box as it is. */
  note?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function RememberMe({
  checked,
  defaultChecked = false,
  state = 'default',
  note,
  disabled,
  onChange,
  ...rest
}: RememberMeProps) {
  const id = useId();
  const [own, setOwn] = useState(defaultChecked);
  const on = checked ?? own;
  const off = disabled || state === 'disabled';
  return (
    <div
      className="ui-remember-me"
      {...dataProps({ checked: String(on), state: off ? 'disabled' : state })}
    >
      <label className="ui-checkbox" {...(state === 'focus' ? { 'data-state': 'focus' } : {})}>
        <input
          type="checkbox"
          aria-describedby={note === undefined ? undefined : id}
          checked={on}
          disabled={off}
          onChange={(e) => {
            if (checked === undefined) setOwn(e.target.checked);
            onChange?.(e);
          }}
          {...rest}
        />
        <span className="ui-checkbox__box"></span>
        <span>로그인 상태 유지</span>
      </label>
      {note !== undefined && (
        <span className="ui-help ui-remember-me__note" id={id} aria-live="polite">
          {note}
        </span>
      )}
    </div>
  );
}
