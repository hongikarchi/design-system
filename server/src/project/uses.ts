import { withoutComments } from './css.ts';
import { contentOf, readAhead } from './contents.ts';
import { applyEdits } from './edit-css.ts';
import { READ, readBytes, textOf } from './files.ts';
import { projectFiles } from './git.ts';
import { WEB_MIRROR, type ProjectLayout } from './layout.ts';
import { keysOf } from './mirror.ts';
import { refsOf, type ReadValue, type ValueFile } from './values.ts';

/** What uses a value: the other values that refer to it, and the files that name it. A doubt counts as a use, because
    a value nothing uses may be deleted: any naming of it in code, and a name put together in code that could become it
    (`--color-${tone}`). */
export async function usesOf(
  project: ProjectLayout,
  files: ValueFile[],
  values: ReadValue[],
  name: string,
): Promise<{ values: string[]; files: string[] }> {
  const { root } = project;
  const usedByValues = values
    .filter((value) => value.name !== name)
    .filter((value) =>
      [...value.atRoot, ...[...value.atThemes.values()].flat()].some((d) =>
        refsOf(d.value).includes(name),
      ),
    );
  const named = new RegExp(`${name.replace(/[$.]/g, '\\$&')}(?![\\w-])`);
  const own = new Map(files.map((file) => [file.file, file]));
  const mirror = textOf(readBytes(root, WEB_MIRROR) ?? Buffer.alloc(0)) ?? '';
  const keys = keysOf(mirror, name);
  // `tokens.type.body.fontSize`, with any of the keys in brackets
  const mirrored =
    keys &&
    new RegExp(
      `\\btokens\\s*${keys.map((key) => `(?:\\??\\.\\s*${key}|(?:\\?\\.)?\\[\\s*['"\`]?${key}['"\`]?\\s*\\])`).join('\\s*')}(?![\\w$])`,
    );
  const all = (await projectFiles(root)).filter((file) => READ.test(file));
  await readAhead(root, all);
  const users = all.filter((file) => {
    if (file === WEB_MIRROR) return false;
    let text = textOf(contentOf(root, file) ?? Buffer.alloc(0));
    if (!text) return false;
    const sheet = own.get(file);
    // in a value file the declarations are values, told above
    if (sheet) {
      const declarations = sheet.sheet.declarations;
      text = applyEdits(
        sheet.text,
        declarations.map(({ start, end }) => ({ start, end, text: '' })),
      );
    }
    if (/\.(css|scss|sass|less)$/i.test(file)) text = withoutComments(text);
    const couldBe = [...text.matchAll(/(--[\w-]+)\$\{/g)].some((m) => name.startsWith(m[1]!));
    return named.test(text) || couldBe || Boolean(mirrored?.test(text));
  });
  return { values: usedByValues.map((value) => value.name), files: users };
}
