import { useState, type FieldsetHTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/form.css';
import '../../lib/ui/topics/indicators.css';
import '../../lib/ui/topics/list-views.css';
import { cx, dataProps } from '../../lib/ui/react';

/** One thing a person may allow: its value, its name and one line of why. */
export interface ConsentItem {
  value: string;
  /** The name of what is allowed (사진과 파일). */
  title: ReactNode;
  /** One line of why it is asked (도면과 사진을 올릴 때 씁니다). */
  desc: ReactNode;
  /** Needed for the service: always on and cannot be unticked, marked 필수. Its input stays focusable and is read as
      checked and unavailable (aria-disabled); its value is always among the values allowed. */
  required?: boolean;
}

/** 동의 목록 (Consent list): what a person allows, one row each, a checkbox with a name and one line of why. Nothing
    is ticked unless the caller says so. Registry: `consent-list` in src/lib/ui/topics/list-views.ts. The root is a
    fieldset: give it a `head`, or an `aria-label` when it has none. */
export interface ConsentListProps extends Omit<
  FieldsetHTMLAttributes<HTMLFieldSetElement>,
  'onChange' | 'defaultValue'
> {
  /** `true` adds a first row that stands for the rest: it ticks or clears them all (a required row stays on) and shows
      when only some are. */
  all?: 'true' | 'false';
  /** Whether a row is required; written as data-required. Left out, it follows the items. */
  required?: 'false' | 'true';
  /** The mark of a required row. */
  requiredContent?: ReactNode;
  /** The group's name, as its legend (권한 허용). */
  head?: ReactNode;
  /** The text of the row that stands for the rest (the registry's part `all`). */
  allContent?: ReactNode;
  /** The name of the row inputs, so a plain form sends the values allowed; the allow-all row has none. */
  name?: string;
  /** The rows. */
  items: ConsentItem[];
  /** The values allowed. Given, the list is controlled; left out, it keeps its own from `defaultValue`. */
  value?: string[];
  defaultValue?: string[];
  /** Called with the values allowed after a change. */
  onChange?: (value: string[]) => void;
}

export function ConsentList({
  all = 'true',
  required,
  requiredContent = '필수',
  head,
  allContent = '모두 허용',
  name,
  items,
  value,
  defaultValue = [],
  onChange,
  className,
  ...rest
}: ConsentListProps) {
  const [own, setOwn] = useState(defaultValue);
  const must = items.filter((i) => i.required).map((i) => i.value);
  const on = [...(value ?? own), ...must];
  // always in the order of items, however they were ticked; a required row is always in
  const set = (picked: string[]) => {
    const next = items.map((i) => i.value).filter((v) => picked.includes(v) || must.includes(v));
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };
  const n = items.filter((i) => on.includes(i.value)).length;
  const every = items.length > 0 && n === items.length;
  return (
    <fieldset
      className={cx('ui-consent-list', className)}
      {...dataProps({ all, required: required ?? String(must.length > 0) })}
      {...rest}
    >
      {head != null && <legend className="ui-consent-list__head">{head}</legend>}
      {all === 'true' && (
        <label className="ui-checkbox ui-consent-list__all">
          <input
            type="checkbox"
            ref={(el) => {
              // indeterminate is a property of the element, not an attribute
              if (el) el.indeterminate = n > 0 && !every;
            }}
            checked={every}
            onChange={(e) => set(e.target.checked ? items.map((i) => i.value) : [])}
          />
          <span className="ui-checkbox__box"></span>
          <span>{allContent}</span>
        </label>
      )}
      <ul className="ui-consent-list__items">
        {items.map((i) => (
          <li key={i.value}>
            <label
              className="ui-checkbox ui-consent-list__item"
              {...(i.required ? { 'data-required': 'true' } : {})}
            >
              {i.required ? (
                <input
                  type="checkbox"
                  name={name}
                  value={i.value}
                  checked
                  aria-disabled
                  onClick={(e) => e.preventDefault()}
                  onChange={() => {}}
                />
              ) : (
                <input
                  type="checkbox"
                  name={name}
                  value={i.value}
                  checked={on.includes(i.value)}
                  onChange={(e) =>
                    set(e.target.checked ? [...on, i.value] : on.filter((v) => v !== i.value))
                  }
                />
              )}
              <span className="ui-checkbox__box"></span>
              <span className="ui-consent-list__text">
                <span className="ui-consent-list__title">
                  {i.title}
                  {i.required && (
                    <span className="ui-required-mark" data-type="word">
                      {requiredContent}
                    </span>
                  )}
                </span>
                <span className="ui-consent-list__desc">{i.desc}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
