/* The files of a change (docs/SPEC.md, "Writing"), in the change dialog and in 활동: first those with their lines, then,
   for a change of many files, its wholly new and deleted ones by folder. */
import { Accordion } from '../components/accordion/Accordion';
import { DiffView } from '../components/diff-view/DiffView';
import { List, ListItem } from '../components/list/List';
import type { DiffFile } from '../lib/program/api';

/** The part or system a file belongs to: `src/lib/ui` of `src/lib/ui/topics/code.css`. */
const folderOf = (path: string): string => path.split('/').slice(0, -1).slice(0, 3).join('/');
const shown = (f: DiffFile): DiffFile =>
  f.binary
    ? { ...f, lines: [{ kind: 'gap', text: '글이 아닌 파일이라 줄을 보이지 않습니다' }] }
    : f;

export function ChangedFiles({ files }: { files: DiffFile[] }) {
  /* without its lines a file says its name only; among many, a picture or a font too */
  const brief = files.some((f) => f.left_out);
  const bare = files.filter((f) => f.left_out || (brief && f.binary && f.change !== 'changed'));
  const whole = files.filter((f) => !bare.includes(f));
  const groups = new Map<string, DiffFile[]>();
  for (const f of bare) {
    const key = `${f.change === 'added' ? '새 파일' : '지우는 파일'}\n${folderOf(f.path)}`;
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
        return (
          <Accordion
            key={key}
            header={
              <>
                <code>{folder || '/'}</code> {what} {own.length}
              </>
            }
          >
            <List density="compact">
              {own.map((f) => (
                <ListItem
                  key={f.path}
                  trailing={null}
                  meta={f.left_out ? `${f.left_out}줄` : undefined}
                >
                  <code>{f.path.slice(folder ? folder.length + 1 : 0)}</code>
                </ListItem>
              ))}
            </List>
          </Accordion>
        );
      })}
    </>
  );
}
