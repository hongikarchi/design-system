import { useState, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 아코디언 (Accordion): a header that opens and closes its panel. Registry: `accordion` in
    src/lib/ui/topics/basics.ts. */
export interface AccordionProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onToggle'> {
  /** Whether the panel is open. Given, the accordion is controlled; left out, it keeps its own state. */
  expanded?: 'false' | 'true';
  /** The first value of `expanded` when the accordion keeps its own state. */
  defaultExpanded?: 'false' | 'true';
  /** Called with the new value when the header is pressed. */
  onExpandedChange?: (expanded: 'false' | 'true') => void;
  /** A shown state, for pictures; on a live screen hover comes from CSS. */
  state?: 'default' | 'hover';
  /** The header line. */
  header?: ReactNode;
  /** What is set in the panel, in short, shown in the header line after its name: a form's settings that keep their
      value folded. Rows under each other then read as names and values. */
  value?: ReactNode;
  /** The panel. It is a div, so it may hold a table or a list. */
  children?: ReactNode;
}

export function Accordion({
  expanded,
  defaultExpanded = 'false',
  onExpandedChange,
  state = 'default',
  header,
  value,
  children,
  className,
  ...rest
}: AccordionProps) {
  const [own, setOwn] = useState(defaultExpanded);
  const open = expanded ?? own;
  return (
    <div
      className={cx('ui-accordion', className)}
      {...dataProps({
        expanded: open,
        state,
        'has-value': value === undefined ? undefined : 'true',
      })}
      {...rest}
    >
      <details open={open === 'true'}>
        <summary
          {...(state === 'hover' ? { 'data-state': 'hover' } : {})}
          onClick={(e) => {
            // The open attribute is React's: the browser's own toggle is stopped and the state decides.
            e.preventDefault();
            const next = open === 'true' ? 'false' : 'true';
            if (expanded === undefined) setOwn(next);
            onExpandedChange?.(next);
          }}
        >
          {value === undefined ? (
            header
          ) : (
            <>
              <span className="ui-accordion__name">{header}</span>{' '}
              <span className="ui-accordion__value">{value}</span>
            </>
          )}
        </summary>
        <div className="ui-accordion__panel">{children}</div>
      </details>
    </div>
  );
}
