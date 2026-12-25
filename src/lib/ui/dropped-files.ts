/* dropped-files.ts: files as the list a file input takes, for the file upload (`file-upload`): its behaviour in a plain
   page (behaviours/form/file-upload.ts) and its React component (src/components/file-upload/). No DOM at import. */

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
