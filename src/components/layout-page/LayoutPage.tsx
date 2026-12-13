import {
  useCallback,
  useLayoutEffect,
  useRef,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';
import '../../lib/layout/layout.css';
import { Layout } from '../../lib/layout/layout';
import { cx } from '../../lib/ui/react';

/** 쪽 (Page): one sheet of a document or a deck, at its frame's fixed size, scaled as a whole to the box it stands in.
    Registry: `page` in src/lib/catalog/layout/page-frame.ts, drawn by the layout system's `Layout.page`
    (src/lib/layout/layout.ts) inside a `.layout-stage`, as here. The page carries `frame` and `mode`, so the parts
    inside it (`LayoutGrid`, `LayoutFacts`, `LayoutNumber`) follow them (ADR-005).

    The root is the stage, the box the caller places (`className`, `style`, `ref` and the rest go to it). Given no
    height of its own, the stage takes the page's proportion at its width (measured from the page before the first
    paint); given a size, it keeps it. The page is centred in it and scaled to fit by `Layout.fit`, again whenever the
    stage changes size. The
    furniture of a template's page (the mark, the step bar, the page number, the page turns) is not drawn: its items
    have no React component yet. */
export interface LayoutPageProps extends HTMLAttributes<HTMLDivElement> {
  /** `a3` is the A3 landscape document (1920 x 1358), `wide` the 16:9 deck (1920 x 1080). */
  frame?: 'a3' | 'wide';
  /** `dark` gives this page alone the dark ground. */
  mode?: 'light' | 'dark';
  /** `document`: the deeper side margin of a 16:9 page that carries a document's content (a schedule, a table),
      as the layout system's templates set it. */
  inset?: 'document';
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
  inset,
  header,
  bleed,
  children,
  className,
  ref,
  ...rest
}: LayoutPageProps) {
  const stage = useRef<HTMLDivElement | null>(null);
  /* before the first paint: the proportion when the caller gave no height, then the scale */
  useLayoutEffect(() => {
    const el = stage.current;
    const page = el?.querySelector<HTMLElement>('.layout-page');
    if (!el || !page) return;
    el.style.aspectRatio = '';
    if (el.clientHeight === 0) el.style.aspectRatio = `${page.offsetWidth} / ${page.offsetHeight}`;
    const fit = () => Layout.fit(el);
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(fit);
    seen.observe(el);
    return () => seen.disconnect();
  }, [frame]);
  const setStage = useCallback(
    (el: HTMLDivElement | null) => {
      stage.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );
  return (
    <div ref={setStage} className={cx('layout-stage', className)} {...rest}>
      <section className="layout-page" data-frame={frame} data-mode={mode} data-inset={inset}>
        {bleed != null && <div className="layout-bleed">{bleed}</div>}
        <div className="layout-main">
          {header}
          <div className="layout-body">{children}</div>
        </div>
      </section>
    </div>
  );
}
