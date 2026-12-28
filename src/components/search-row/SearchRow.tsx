import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/search.css';
import { wireSearchRow } from '../../lib/ui/behaviours/search/search-row';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { Button } from '../button/Button';
import { Tooltip, TooltipAnchor } from '../tooltip/Tooltip';
import { SearchBar, type SearchBarProps } from '../search-bar/SearchBar';

/** 검색 줄 (Search row): the filters over a list and its search in one row. The search is a button at rest; pressed, the
    field takes the whole row and the filters are not seen. It stays open while it holds a word; the cross, Escape in the
    empty field, or leaving it empty gives the row back. At rest the field is not seen and takes no focus: `autoFocus`
    and `ref.focus()` do not open the row, a `click()` on its button (`.ui-search-row__open`) does. `onKeyDown` hears
    every key but the Escape that closes the row. Registry: `search-row` in src/lib/ui/topics/search.ts.
    `className` goes to the row, everything else to the SearchBar in it:
    `<SearchRow placeholder="할 일 찾기" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')}>
    <FilterChips overflow="scroll" … /></SearchRow>`. */
export interface SearchRowProps extends Omit<SearchBarProps, 'state' | 'disabled'> {
  /** What stands in the row at rest: filters, a sort control, buttons. FilterChips with `overflow="scroll"` stay on one
      line at any width. */
  children?: ReactNode;
}

export function SearchRow({ children, className, ...search }: SearchRowProps) {
  const root = useRef<HTMLDivElement>(null);
  const { value, defaultValue, placeholder = '찾기', 'aria-label': label = placeholder } = search;
  // drawn once: from then on the behaviour writes it, by the word and the focus
  const [expanded] = useState(value || defaultValue ? 'true' : 'false');
  useLayoutEffect(() => wireSearchRow(root.current!), [value]);
  return (
    <div ref={root} className={cx('ui-search-row', className)} {...dataProps({ expanded })}>
      <div className="ui-search-row__filters">{children}</div>
      <TooltipAnchor>
        <Button
          className="ui-search-row__open"
          variant="ghost"
          icon="only"
          iconContent={uiIcon('search')}
          aria-label={label}
        />
        {/* the button's own name, seen: not read a second time. At its left, or a long one leaves the screen */}
        <Tooltip side="left" role={undefined} aria-hidden>
          {label}
        </Tooltip>
      </TooltipAnchor>
      <SearchBar {...search} />
    </div>
  );
}
