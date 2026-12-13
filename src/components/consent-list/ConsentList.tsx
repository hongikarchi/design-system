import { useState, type FieldsetHTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/form.css';
import '../../lib/ui/topics/list-views.css';
import { cx, dataProps } from '../../lib/ui/react';

/** One thing a person may allow: its value, its name and one line of why. */
export interface ConsentItem {
  value: string;
  /** The name of what is allowed (사진과 파일). */
  title: ReactNode;
  /** One line of why it is asked (도면과 사진을 올릴 때 씁니다). */
  desc: ReactNode;
}

/** 동의 목록 (Consent list): what a person allows, one row each, a checkbox with a name and one line of why. Nothing
    is ticked unless the caller says so. Registry: `consent-list` in src/lib/ui/topics/list-views.ts. The root is a
    fieldset: give it a `head`, or an `aria-label` when it has none. */
export interface ConsentListProps extends Omit<
  FieldsetHTMLAttributes<HTMLFieldSetElement>,
  'onChange' | 'defaultValue'
> {
  /** `true` adds a first row that stands for the rest: it ticks or clears them all and shows when only some are. */
  all?: 'true' | 'false';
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
  const on = value ?? own;
  // always in the order of items, however they were ticked
  const set = (picked: string[]) => {
    const next = items.map((i) => i.value).filter((v) => picked.includes(v));
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };
  const n = items.filter((i) => on.includes(i.value)).length;
  const every = items.length > 0 && n === items.length;
  return (
    <fieldset className={cx('ui-consent-list', className)} {...dataProps({ all })} {...rest}>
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
            <label className="ui-checkbox ui-consent-list__item">
              <input
                type="checkbox"
                name={name}
                value={i.value}
                checked={on.includes(i.value)}
                onChange={(e) =>
                  set(e.target.checked ? [...on, i.value] : on.filter((v) => v !== i.value))
                }
              />
              <span className="ui-checkbox__box"></span>
              <span className="ui-consent-list__text">
                <span className="ui-consent-list__title">{i.title}</span>
                <span className="ui-consent-list__desc">{i.desc}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
