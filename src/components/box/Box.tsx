import { useId, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps, type Category } from '../../lib/ui/react';

/** 상자 (Box): a hairline box that holds rows a person presses one by one, a table, or a short text; it is not pressed
    itself (a thing pressed as a whole is a `Card`). Registry: `box` in src/lib/ui/topics/basics.ts. It is a section,
    named by its heading; without one give `aria-label` where it needs a name. */
export interface BoxProps extends Omit<HTMLAttributes<HTMLElement>, 'content'> {
  /** `rows` holds a `List` (a hairline is drawn between its rows) or a `Table` (which draws no edge of its own here);
      `text` holds words or a chart, with the card's margin. */
  content?: 'rows' | 'text';
  /** `quiet` stands back from the page on the quiet ground. */
  ground?: 'surface' | 'quiet';
  /** `highlight`: the one box of a screen that holds what is new or meant now. Not for ornament. */
  tone?: 'default' | 'highlight';
  /** The category whose things it holds, by its number; its face is the category's. Name the category in words too. */
  category?: Category;
  /** Where the category's face lies: on the whole box, or on its head only (a column with content of its own colours). */
  face?: 'box' | 'head';
  /** The title, at the head's start. The head is drawn when there is a heading or an action. */
  heading?: ReactNode;
  /** The heading's level in the page; 2 by default. */
  headingLevel?: 2 | 3 | 4;
  /** A short quiet word after the heading: how many, in what order. */
  note?: ReactNode;
  /** A small quiet line under the heading, for one that is a finding: of what, of when, in which unit
      (지난 12달 · 만원). */
  caption?: ReactNode;
  /** `none` leaves out the line under the head: for a short box whose heading and content are one thing (a figure, a
      few bars). */
  rule?: 'hair' | 'none';
  /** What is pressed at the head's end: a small `Button`, a `Kebab`. */
  action?: ReactNode;
  /** A quiet line under the content. */
  foot?: ReactNode;
  /** What the box holds. */
  children?: ReactNode;
}

const given = (x: ReactNode) => x != null && x !== false && x !== '';

export function Box({
  content = 'rows',
  ground = 'surface',
  tone = 'default',
  category,
  face = 'box',
  heading,
  headingLevel = 2,
  note,
  caption,
  rule = 'hair',
  action,
  foot,
  children,
  className,
  ...rest
}: BoxProps) {
  const id = useId();
  const Title = `h${headingLevel}` as const;
  return (
    <section
      className={cx('ui-box', className)}
      {...dataProps({
        content,
        ground,
        tone: tone === 'highlight' ? tone : undefined,
        category: category == null ? undefined : String(category),
        face: category != null && face === 'head' ? face : undefined,
        rule: rule === 'none' ? rule : undefined,
        caption: given(caption) ? 'true' : undefined,
      })}
      {...(given(heading) ? { 'aria-labelledby': id } : {})}
      {...rest}
    >
      {[heading, note, caption, action].some(given) && (
        <div className="ui-box__head">
          {given(heading) && (
            <Title className="ui-box__title" id={id}>
              {heading}
            </Title>
          )}
          {given(note) && <span className="ui-box__note">{note}</span>}
          {given(caption) && <p className="ui-box__caption">{caption}</p>}
          {given(action) && <div className="ui-box__action">{action}</div>}
        </div>
      )}
      <div className="ui-box__content">{children}</div>
      {given(foot) && <div className="ui-box__foot">{foot}</div>}
    </section>
  );
}
