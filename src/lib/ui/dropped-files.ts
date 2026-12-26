/* dropped-files.ts: files that are dropped, in one place for the plain pages (behaviours/) and the React components: as
   the list a file input takes, for the file upload (`file-upload`), and on the rows of a list that take them
   (`grouped-list`). No DOM at import. */

/** A list made of these files; null in a browser that makes none (Safari before 14.1). */
export function fileList(files: File[]): FileList | null {
  try {
    const made = new DataTransfer();
    files.forEach((f) => made.items.add(f));
    return made.files;
  } catch {
    return null;
  }
}

/** What a file input takes of a drop, read inside its event: no folder, since a form with one in it cannot be sent, and
    one file unless `multiple`. Null when that is nothing, or a list this browser cannot make. */
export function droppedFiles(data: DataTransfer, multiple: boolean): FileList | null {
  const files = [...data.items]
    .filter((item) => item.kind === 'file' && !item.webkitGetAsEntry()?.isDirectory)
    .map((item) => item.getAsFile()!)
    .slice(0, multiple ? undefined : 1);
  if (!files.length) return null;
  return files.length === data.files.length ? data.files : fileList(files);
}

/** Files dragged over a list some rows of which take them (`data-drop`), given each `dragover`, `dragleave` and `drop`
    in it. The row under the files says `data-drop="over"`. Anywhere else on the list the drop is refused, or the browser
    would open the file in the place of the page. What was dropped on a row is returned with it. */
export function filesOnRows(
  e: DragEvent,
  list: Element,
): { row: HTMLElement; files: File[] } | null {
  const mark = (row: HTMLElement | null) => {
    const was = list.querySelector<HTMLElement>('[data-drop="over"]');
    if (was === row) return;
    if (was) was.dataset.drop = 'true';
    if (row) row.dataset.drop = 'over';
  };
  if (e.type === 'dragleave') {
    if (!list.contains(e.relatedTarget as Node | null)) mark(null);
    return null;
  }
  // a text or a link is not for a row; what stands in one may take the files itself (a file upload in its card)
  const ours = !e.defaultPrevented && e.dataTransfer!.types.includes('Files');
  const at = e.target as Element | Text; // some browsers name the words the pointer is on
  const row = ours
    ? (('closest' in at ? at : at.parentElement)?.closest<HTMLElement>('[data-drop]') ?? null)
    : null;
  mark(e.type === 'drop' ? null : row);
  if (!ours || !list.querySelector('[data-drop]')) return null;
  e.preventDefault();
  if (!row) e.dataTransfer!.dropEffect = 'none';
  const files = e.type === 'drop' && row ? droppedFiles(e.dataTransfer!, true) : null;
  return files && { row: row!, files: [...files] };
}
