import { useLayoutEffect, useRef, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/login.css';
import { wireMaskedValue } from '../../lib/ui/behaviours/login/masked-value';
import { cx, dataProps } from '../../lib/ui/react';

/** 가려진 값 (Masked value): a value that is seen only when it is asked for: its name, ten dots, 보기 and 복사.
    Registry: `masked-value` in src/lib/ui/topics/login.ts. The value is no prop and no state: the part asks for it at
    every press, writes it into the page while it is shown, and takes it out again. */
export interface MaskedValueProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onCopy'> {
  /** What the value is (출입문 번호). It does not say whose: where one row goes from record to record, give `record`. */
  name: string;
  /** Whose value it is (the record's id). With another one the row starts anew: what was shown is gone, and what was
      asked for the record before is thrown away, also when it was to be copied. Needed where the same row can become
      another record's, as in a panel beside a list; not where every record has a row, or a `key`, of its own. */
  record?: string | number;
  /** Gives the value, to show it or to copy it. Null leaves it masked; a refused promise says that it could not be
      had. */
  onAsk: (why: 'show' | 'copy') => string | null | Promise<string | null>;
  /** How long the value stays, in seconds. */
  seconds?: number;
  /** `false`: it can be copied, never seen. */
  reveal?: 'true' | 'false';
  /** What stands after the two buttons: a DropdownMenu with a Kebab. */
  children?: ReactNode;
}

export function MaskedValue({
  name,
  record,
  onAsk,
  seconds = 20,
  reveal = 'true',
  children,
  className,
  ...rest
}: MaskedValueProps) {
  const root = useRef<HTMLDivElement>(null);
  const ask = useRef(onAsk);
  useLayoutEffect(() => {
    ask.current = onAsk;
  });
  // the behaviour writes the state, the words of the buttons and the value itself, so React holds none of them; it
  // starts anew, masked, when the row becomes another value's: before that is drawn, so the old value is never seen
  // under the new name
  useLayoutEffect(
    () => wireMaskedValue(root.current!, { ask: (why) => ask.current(why), seconds }),
    [record, name, seconds, reveal],
  );
  const button = (hook: 'data-show' | 'data-copy', word: string) => (
    <button
      type="button"
      className="ui-button"
      {...dataProps({ variant: 'ghost', size: 's' })}
      {...{ [hook]: '' }}
    >
      <span className="ui-vh">{`${name} `}</span>
      <span data-word="">{word}</span>
    </button>
  );
  return (
    <div
      ref={root}
      className={cx('ui-masked-value', className)}
      {...dataProps({ reveal, state: 'masked' })}
      {...rest}
    >
      <span className="ui-masked-value__name">{name}</span>
      <span className="ui-masked-value__value">
        <span className="ui-masked-value__dots" aria-hidden="true">
          ••••••••••
        </span>
        <span className="ui-masked-value__said ui-vh">가려짐</span>
        <span className="ui-masked-value__text" />
        <span className="ui-masked-value__left" aria-hidden="true" />
      </span>
      <span className="ui-masked-value__tools">
        {reveal === 'true' && button('data-show', '보기')}
        {button('data-copy', '복사')}
        {children}
      </span>
      <span className="ui-vh" role="status" />
    </div>
  );
}

/** Several masked values on one ground. */
export function MaskedValueGroup({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('ui-masked-value-group', className)} {...rest} />;
}
