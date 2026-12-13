import { useState, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/code.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { Tag } from '../tag/Tag';

/** One line of a change: added, removed, kept, or a run of kept lines left out (its text says how many). */
export interface DiffLine {
  kind: 'add' | 'del' | 'same' | 'gap';
  /** The line's number in the old file (removed and kept lines). */
  old?: number;
  /** The line's number in the new file (added and kept lines). */
  new?: number;
  text: string;
}

/** One file of a change. */
export interface DiffFile {
  path: string;
  /** The file has changes not yet committed: marked with a warn tag in its head. */
  uncommitted?: boolean;
  lines: DiffLine[];
}

/** 바뀐 내용 (Diff view): a change file by file, a head per file over its numbered lines; a removed line has a minus
    and the danger ground, an added one a plus and the ok ground. Registry: `diff-view` in src/lib/ui/topics/code.ts. */
export interface DiffViewProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Unified lists the lines in one column; split puts the old file at the left and the new at the right. */
  layout?: 'unified' | 'split';
  /** Collapsed starts with the heads only; a head's press folds and opens its file either way. */
  state?: 'default' | 'collapsed';
  files: DiffFile[];
  /** The words of the uncommitted mark. */
  uncommittedLabel?: ReactNode;
}

const signs: Record<string, string> = { add: '+', del: '-', same: '', gap: '' };
const No = ({ n }: { n?: number }) => <span className="ui-diff-view__no">{n ?? ''}</span>;
const Sign = ({ kind }: { kind: string }) => (
  <span className="ui-diff-view__sign" aria-hidden="true">
    {signs[kind]}
  </span>
);
const Text = ({ text }: { text: string }) => <span className="ui-diff-view__text">{text}</span>;
const Gap = ({ line }: { line: DiffLine }) => (
  <div className="ui-diff-view__row" data-kind="gap">
    <Text text={line.text} />
  </div>
);

/** Split rows: a run of removed lines faces the run of added lines that follows it; a kept line faces itself. The
    registry (src/lib/ui/topics/code.ts) pairs them the same way. */
export function splitRows(lines: DiffLine[]): ([DiffLine | null, DiffLine | null] | DiffLine)[] {
  const rows: ([DiffLine | null, DiffLine | null] | DiffLine)[] = [];
  for (let i = 0; i < lines.length;) {
    const l = lines[i]!;
    if (l.kind === 'gap') {
      rows.push(l);
      i++;
    } else if (l.kind === 'same') {
      rows.push([l, l]);
      i++;
    } else {
      const del: DiffLine[] = [];
      const add: DiffLine[] = [];
      while (lines[i]?.kind === 'del') del.push(lines[i++]!);
      while (lines[i]?.kind === 'add') add.push(lines[i++]!);
      for (let k = 0; k < Math.max(del.length, add.length); k++)
        rows.push([del[k] ?? null, add[k] ?? null]);
    }
  }
  return rows;
}

const Half = ({ line, side }: { line: DiffLine | null; side: 'old' | 'new' }) =>
  line ? (
    <span className="ui-diff-view__half" data-kind={line.kind}>
      <No n={line[side]} />
      <Sign kind={line.kind} />
      <Text text={line.text} />
    </span>
  ) : (
    <span className="ui-diff-view__half" data-kind="none" />
  );

function Lines({ lines, split }: { lines: DiffLine[]; split: boolean }) {
  if (split)
    return splitRows(lines).map((r, i) =>
      Array.isArray(r) ? (
        <div key={i} className="ui-diff-view__row">
          <Half line={r[0]} side="old" />
          <Half line={r[1]} side="new" />
        </div>
      ) : (
        <Gap key={i} line={r} />
      ),
    );
  return lines.map((l, i) =>
    l.kind === 'gap' ? (
      <Gap key={i} line={l} />
    ) : (
      <div key={i} className="ui-diff-view__row" data-kind={l.kind}>
        <No n={l.old} />
        <No n={l.new} />
        <Sign kind={l.kind} />
        <Text text={l.text} />
      </div>
    ),
  );
}

export function DiffView({
  layout = 'unified',
  state = 'default',
  files,
  uncommittedLabel = '커밋 안 됨',
  className,
  ...rest
}: DiffViewProps) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <div className={cx('ui-diff-view', className)} {...dataProps({ layout, state })} {...rest}>
      {files.map((f, i) => {
        const key = `${i}:${f.path}`;
        const isOpen = open[key] ?? state !== 'collapsed';
        return (
          <section key={key} className="ui-diff-view__file">
            <button
              type="button"
              className="ui-diff-view__head"
              aria-expanded={isOpen}
              onClick={() => setOpen((o) => ({ ...o, [key]: !isOpen }))}
            >
              {uiIcon('chevron-right')}
              <span className="ui-diff-view__path">{f.path}</span>
              {f.uncommitted && <Tag tone="warn">{uncommittedLabel}</Tag>}
            </button>
            <div className="ui-diff-view__lines" hidden={!isOpen}>
              <Lines lines={f.lines} split={layout === 'split'} />
            </div>
          </section>
        );
      })}
    </div>
  );
}
