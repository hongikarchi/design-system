import { useEffect, useRef, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import '../../lib/layout/layout.css';
import { Layout } from '../../lib/layout/layout';
import { cx } from '../../lib/ui/react';

/** 쪽 (Page): one sheet of a document or a deck, at its frame's fixed size, scaled as a whole to the box it stands in.
    Registry: `page` in src/lib/catalog/layout/page-frame.ts, drawn by the layout system's `Layout.page`
    (src/lib/layout/layout.ts) inside a `.layout-stage`, as here. The page carries `frame` and `mode`, so the parts
    inside it (`LayoutGrid`, `LayoutFacts`, `LayoutNumber`) follow them (ADR-005).

    The root is the stage, the box the caller places and sizes (`className`, `style`, `ref` and the rest go to it);
    the page is centred in it and scaled to fit by `Layout.fit`, again whenever the stage changes size. The
    furniture of a template's page (the mark, the step bar, the page number, the page turns) is not drawn: its items
    have no React component yet. */
export interface LayoutPageProps extends HTMLAttributes<HTMLDivElement> {
  /** `a3` is the A3 landscape document (1920 x 1358), `wide` the 16:9 deck (1920 x 1080). */
  frame?: 'a3' | 'wide';
  /** `dark` gives this page alone the dark ground. */
  mode?: 'light' | 'dark';
  /** The title block above the content (`LayoutHeader`); left out, the content starts at the top. */
  header?: ReactNode;
  /** A picture behind the whole page; the caller gives its shade. */
  bleed?: ReactNode;
  /** The content area: usually a `LayoutGrid` with its slots. */
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function LayoutPage({
  frame = 'a3',
  mode = 'light',
  header,
  bleed,
  children,
  className,
  ref,
  ...rest
}: LayoutPageProps) {
  const stage = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => Layout.fit(el);
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(el);
    return () => seen.disconnect();
  }, [frame]);
  return (
    <div
      ref={(el) => {
        stage.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
      className={cx('layout-stage', className)}
      {...rest}
    >
      <section className="layout-page" data-frame={frame} data-mode={mode}>
        {bleed !== undefined && <div className="layout-bleed">{bleed}</div>}
        <div className="layout-main">
          {header}
          <div className="layout-body">{children}</div>
        </div>
      </section>
    </div>
  );
}
