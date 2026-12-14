/* The files of a change (docs/SPEC.md, "Writing"), in the change dialog and in 활동: first those with their lines, then,
   for a change of many files, its wholly new and deleted ones by folder. One of those shows its lines when it is
   opened: they are read then (`get_preview`), a page at a time. */
import { useState } from 'react';
import { Accordion } from '../components/accordion/Accordion';
import { Button } from '../components/button/Button';
import { DiffView } from '../components/diff-view/DiffView';
import { List, ListItem } from '../components/list/List';
import { Skeleton } from '../components/skeleton/Skeleton';
import { api, type ApiError, type DiffFile, type DiffLine } from '../lib/program/api';
import { asApiError } from '../lib/program/session';

/** The part or system a file belongs to: `src/lib/ui` of `src/lib/ui/topics/code.css`. */
const folderOf = (path: string): string => path.split('/').slice(0, -1).slice(0, 3).join('/');
/** Where lines begin, in words: the server says it as git does (`@@ -187,6 +187,6 @@`), for agents. */
const inWords = (line: DiffLine): DiffLine => {
  const at = line.kind === 'gap' && /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line.text);
  return at ? { ...line, text: `${+at[2]! || +at[1]!}번째 줄부터` } : line;
};
const shown = (f: DiffFile): DiffFile =>
  f.binary
    ? { ...f, lines: [{ kind: 'gap', text: '글이 아닌 파일이라 줄을 보이지 않습니다' }] }
    : { ...f, lines: f.lines.map(inWords) };

/** A file under its name: its lines show when it is opened, and are read then when they were left out. */
function Folded({ file, name, of }: { file: DiffFile; name: string; of: Change }) {
  const [page, setPage] = useState<{ lines: DiffLine[]; next: number | null } | undefined>(
    file.left_out ? undefined : { lines: shown(file).lines, next: null },
  );
  const left = file.left_out_counts;
  const count = left
    ? left.added + left.removed
    : file.lines.filter((l) => /^(add|del)$/.test(l.kind)).length;
  const [error, setError] = useState<ApiError>();
  const read = async () => {
    setError(undefined);
    try {
      const from = page?.next ?? undefined;
      const { lines, next } = await api.get_preview({ ...of, path: file.path, from });
      setPage({ lines: [...(page?.lines ?? []), ...lines], next });
    } catch (e) {
      setError(asApiError(e));
    }
  };
  return (
    <Accordion
      onExpandedChange={(now) => now === 'true' && !page && void read()}
      header={
        <>
          <code>{name}</code> {count}줄
        </>
      }
    >
      {page && <DiffView files={[{ ...file, lines: page.lines.map(inWords) }]} layout="unified" />}
      {error ? (
        <p className="screen__note">
          {error.message}{' '}
          <Button variant="secondary" size="s" onClick={() => void read()}>
            다시 보기
          </Button>
        </p>
      ) : !page ? (
        <Skeleton shape="block" />
      ) : (
        page.next !== null && (
          <Button variant="secondary" size="s" onClick={() => void read()}>
            이어서 보기 ({page.lines.length} / {file.left_out}줄)
          </Button>
        )
      )}
    </Accordion>
  );
}

/** The change its files are of: a preview's id, or an entry's in 활동. */
interface Change {
  project: string;
  preview: string;
}

/** The files a project changed itself: they stay, and none of this is written (`update_design_system`). */
export const KeptFiles = ({ files, of }: { files: DiffFile[]; of: Change }) => (
  <div data-kept>
    {files.map((f) => (
      <Folded key={f.path} file={f} name={f.path} of={of} />
    ))}
  </div>
);

export function ChangedFiles({ files, of }: { files: DiffFile[]; of: Change }) {
  /* without its lines a file says its name only; among many, a picture or a font too */
  const brief = files.some((f) => f.left_out);
  const bare = files.filter((f) => f.left_out || (brief && f.binary && f.change !== 'changed'));
  const whole = files.filter((f) => !bare.includes(f));
  const groups = new Map<string, DiffFile[]>();
  for (const f of bare) {
    const key = `${{ added: '새 파일', changed: '바뀌는 파일', deleted: '지우는 파일' }[f.change]}\n${folderOf(f.path)}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  return (
    <>
      {whole.length > 0 && (
        <DiffView
          files={whole.map(shown)}
          layout="unified"
          uncommittedLabel="커밋하지 않은 변경 있음"
        />
      )}
      {[...groups].map(([key, own]) => {
        const [what, folder] = key.split('\n');
        const within = (f: DiffFile) => f.path.slice(folder ? folder.length + 1 : 0);
        return (
          <Accordion
            key={key}
            header={
              <>
                <code>{folder || '/'}</code> {what} {own.length}
              </>
            }
          >
            {own
              .filter((f) => f.left_out)
              .map((f) => (
                <Folded key={f.path} file={f} name={within(f)} of={of} />
              ))}
            {/* a picture or a font has no lines to open */}
            {own.some((f) => !f.left_out) && (
              <List density="compact">
                {own
                  .filter((f) => !f.left_out)
                  .map((f) => (
                    <ListItem key={f.path} trailing={null}>
                      <code>{within(f)}</code>
                    </ListItem>
                  ))}
              </List>
            )}
          </Accordion>
        );
      })}
    </>
  );
}
