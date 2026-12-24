import { useState, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/form.css';
import '../../lib/ui/topics/login.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** One of the terms a person is asked to agree to. */
export interface Term {
  value: string;
  /** Its name (이용 약관). */
  title: string;
  /** Whether a person cannot go on without it: marked 필수, otherwise 선택. */
  required?: boolean;
}

/** 약관 동의 (Terms consent): agreeing to the terms at sign-up, one row each under a row that stands for all. Registry:
    `terms-consent` in src/lib/ui/topics/login.ts. Nothing is ticked until the person ticks it, the required rows
    included. */
export interface TermsConsentProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'onChange' | 'defaultValue' | 'children'
> {
  /** Worked out from what is ticked; a given one wins, for pictures. */
  state?: 'empty' | 'required-done' | 'all-done';
  /** The rows. */
  terms: Term[];
  /** The values agreed to. Given, the rows are controlled; left out, they keep their own from `defaultValue`. */
  value?: string[];
  defaultValue?: string[];
  /** Called after a change with the values agreed to, in the order of `terms`, and whether every required one is
      among them. */
  onChange?: (value: string[], done: boolean) => void;
  /** Opens the whole text of a term, by its `value`. The rows have their chevron only when it is given. */
  onView?: (value: string) => void;
}

export function TermsConsent({
  state,
  terms,
  value,
  defaultValue = [],
  onChange,
  onView,
  className,
  ...rest
}: TermsConsentProps) {
  const [own, setOwn] = useState(defaultValue);
  const on = value ?? own;
  const waiting = (agreed: string[]) =>
    terms.filter((t) => t.required && !agreed.includes(t.value)).length;
  const set = (picked: string[]) => {
    const next = terms.map((t) => t.value).filter((v) => picked.includes(v));
    if (value === undefined) setOwn(next);
    onChange?.(next, !waiting(next));
  };
  const n = terms.filter((t) => on.includes(t.value)).length;
  // terms not loaded yet are not agreed to
  const every = n > 0 && n === terms.length;
  const left = waiting(on);
  return (
    <div
      className={cx('ui-terms-consent', className)}
      {...dataProps({
        state: state ?? (every ? 'all-done' : left || !terms.length ? 'empty' : 'required-done'),
      })}
      role="group"
      aria-label="약관 동의"
      {...rest}
    >
      <div className="ui-terms-consent__all">
        <label className="ui-checkbox">
          <input
            type="checkbox"
            ref={(el) => {
              // indeterminate is a property of the element, not an attribute
              if (el) el.indeterminate = n > 0 && !every;
            }}
            checked={every}
            onChange={(e) => set(e.target.checked ? terms.map((t) => t.value) : [])}
          />
          <span className="ui-checkbox__box"></span>
          <span>전체 동의</span>
        </label>
        {terms.some((t) => t.required) && (
          <span className="ui-tag ui-terms-consent__status" aria-live="polite">
            {left ? `필수 ${left}개 남음` : '필수 완료'}
          </span>
        )}
      </div>
      {terms.map((t) => (
        <div key={t.value} className="ui-terms-consent__row">
          <label className="ui-checkbox ui-terms-consent__check">
            <input
              type="checkbox"
              checked={on.includes(t.value)}
              onChange={(e) =>
                set(e.target.checked ? [...on, t.value] : on.filter((v) => v !== t.value))
              }
            />
            <span className="ui-checkbox__box"></span>
            <span className="ui-terms-consent__name">
              {t.title}
              <em data-required={Boolean(t.required)}>{t.required ? '필수' : '선택'}</em>
            </span>
          </label>
          {onView && (
            <button
              type="button"
              className="ui-terms-consent__view"
              aria-label={`${t.title} 전문 보기`}
              onClick={() => onView(t.value)}
            >
              {uiIcon('chevron-right', 's')}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
