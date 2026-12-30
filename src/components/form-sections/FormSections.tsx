import {
  createElement,
  useId,
  type FormHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/form.css';
import { cx } from '../../lib/ui/react';

/** 입력 구역 (Form sections): a long form in named sections. It measures the place it stands in, not the window: one
    column no wider than is read, the short fields of a FormRow in pairs from 30rem, the sections' names beside their
    fields from 50rem. Under 30rem the answers stay at the foot of what scrolls: put the form right in it (a SplitPane,
    an AppFrame's screen), last. It is the `<form>`. Registry: `form-sections` in src/lib/ui/topics/form.ts. */
export interface FormSectionsProps extends FormHTMLAttributes<HTMLFormElement> {
  /** What ends the form: Buttons, the primary one (`type="submit"`) last. */
  actions?: ReactNode;
  /** FormSections. */
  children?: ReactNode;
}

export function FormSections({ actions, children, className, ...rest }: FormSectionsProps) {
  return (
    <form className={cx('ui-form-sections', className)} {...rest}>
      <div className="ui-form-sections__column">
        {children}
        {actions != null && <div className="ui-form-sections__actions">{actions}</div>}
      </div>
    </form>
  );
}

export interface FormSectionProps extends HTMLAttributes<HTMLElement> {
  /** The section's name. */
  heading: ReactNode;
  /** The name's level in the page; 2 by default. */
  headingLevel?: 2 | 3 | 4;
  /** Its fields, and FormRows of them. */
  children?: ReactNode;
}

/** One section of the form: its name and its fields. */
export function FormSection({
  heading,
  headingLevel = 2,
  children,
  className,
  ...rest
}: FormSectionProps) {
  const id = useId();
  return (
    <section className={cx('ui-form-sections__section', className)} aria-labelledby={id} {...rest}>
      {createElement(`h${headingLevel}`, { className: 'ui-form-sections__name', id }, heading)}
      <div className="ui-form-sections__fields">{children}</div>
    </section>
  );
}

/** Two short fields that stand side by side where there is room. */
export function FormRow({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('ui-form-sections__row', className)} {...rest} />;
}
