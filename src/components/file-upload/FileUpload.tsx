import {
  useEffect,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/form.css';
import { droppedFiles, fileList } from '../../lib/ui/dropped-files';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** A file shown as uploaded: its name and its size in bytes (a `File` is one), or the size already written. */
export interface UploadedFile {
  name: string;
  size: number | string;
}

/** Bytes as the registry writes them: MB with one decimal over 1MB, else whole KB (at least 1). */
const sizeOf = (b: number | string) =>
  typeof b === 'string'
    ? b
    : b > 1048576
      ? (b / 1048576).toFixed(1) + 'MB'
      : Math.max(1, Math.round(b / 1024)) + 'KB';

const isOf = (list: FileList | null, files: File[]) =>
  list?.length === files.length && files.every((f, i) => f === list[i]);

/** 파일 업로드 (File upload): a dashed place to drop files on, or to press to choose them. Registry: `file-upload` in
    src/lib/ui/topics/form.ts. Empty, the root is a label around a file input that is not drawn; with a file, a
    div that shows the first file (and how many more) with a cross that takes them away, and the input, hidden; a drop
    on it takes the place of the files. A dropped file is told as a chosen one is, by one `change` of the input. With
    `name`, a form sends what is shown, the files the input holds. Dragging over is React state. `className`, handlers
    and `aria-*` go to the root, where the files are dropped; `accept`, `multiple` and `name` to the input. */
export interface FileUploadProps extends Omit<HTMLAttributes<HTMLElement>, 'onChange'> {
  /** A shown state, for pictures; on a live screen hover comes from CSS, `dragover` from a drag over the root and
      `filled` from the files. */
  state?: 'default' | 'hover' | 'dragover' | 'filled';
  /** Turned off: the input and the cross are the elements' own `disabled`, a drop is refused, and it is drawn
      turned off, with or without a file shown. */
  disabled?: boolean;
  /** The words of the empty place; by default 끌어다 놓거나 파일 고르기 (폴더 고르기). Put what is pressed in a `<u>`. */
  label?: ReactNode;
  /** What may be uploaded, under the words (types, size). */
  hint?: ReactNode;
  /** The files shown. Given, they are controlled; left out, the upload keeps the ones chosen or dropped. A form sends
      those that are a `File`; one that is only a name and a size has nothing to send. */
  files?: UploadedFile[];
  /** Called with the files chosen or dropped. */
  onFiles?: (files: File[]) => void;
  /** Called when the files are taken away: by the cross, or by a reset of the form where the upload has a `name` and no
      `files`. Without a `name` the page sends the files itself, so a reset leaves them. */
  onRemove?: () => void;
  accept?: string;
  multiple?: boolean;
  name?: string;
  /** The picker asks for a whole folder, and `onFiles` gets all files in it. A drop is the page's own, by `onDrop`: its
      list of files does not say what lies in a folder. */
  folder?: boolean;
}

export function FileUpload({
  state = 'default',
  disabled = false,
  label,
  hint,
  files,
  onFiles,
  onRemove,
  accept,
  multiple = true,
  name,
  folder = false,
  className,
  onDragOver,
  onDragLeave,
  onDrop,
  ...rest
}: FileUploadProps) {
  const [own, setOwn] = useState<UploadedFile[]>([]);
  const [over, setOver] = useState(false);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const input = useRef<HTMLInputElement>(null);
  const picked = useRef<FileList>(null); // the files last taken in, until they are taken away
  const refocus = useRef<Element>(null); // what had the focus as the cross was pressed
  const shown = files ?? own;
  useEffect(() => {
    /* the input holds what is shown: that is what a form sends. Between empty and filled it is a new element (a label
       and a div), which takes the list the last one held */
    const el = input.current!;
    const real = shown.filter((f) => f instanceof File);
    if (!isOf(el.files, real)) {
      el.value = '';
      const list = isOf(picked.current, real) ? picked.current : fileList(real);
      if (list?.length) el.files = list;
    }
    /* the cross is gone once the file is taken away, at once or when the page says so: the focus goes to the file input
       that comes back, unless a person has gone on elsewhere meanwhile */
    if (refocus.current && !el.hidden) {
      if ([refocus.current, document.body].includes(document.activeElement!)) el.focus();
      refocus.current = null;
    }
    /* the form empties the input after the event, if nobody holds it back */
    const { form } = el;
    const reset = (e: Event) =>
      setTimeout(() => {
        if (e.defaultPrevented) return;
        if (files !== undefined || !name) return redraw(); // still shown: back into the input
        setOwn([]);
        if (picked.current) onRemove?.();
        picked.current = null;
      });
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  });
  const drop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    const got = disabled || folder ? null : droppedFiles(e.dataTransfer, multiple);
    if (!got) return;
    input.current!.files = got;
    input.current!.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const first = shown[0];
  const filled = !!first || state === 'filled';
  const field = (
    <input
      ref={input}
      type="file"
      className="ui-vh"
      hidden={filled}
      multiple={multiple}
      accept={accept}
      name={name}
      {...(folder ? { webkitdirectory: '' } : {})}
      disabled={disabled}
      onChange={(e: ChangeEvent<HTMLInputElement>) => {
        const got = [...e.target.files!];
        if (!got.length) return;
        picked.current = e.target.files;
        if (files === undefined) setOwn(got);
        else redraw(); // the input goes back to what the page shows
        onFiles?.(got);
      }}
    />
  );
  if (filled)
    return (
      <div
        className={cx('ui-file-upload', className)}
        {...dataProps({ state: 'filled', disabled: String(disabled) })}
        onDragOver={(e: DragEvent<HTMLElement>) => {
          onDragOver?.(e);
          e.preventDefault();
          if (disabled) e.dataTransfer.dropEffect = 'none';
        }}
        onDragLeave={onDragLeave}
        onDrop={(e: DragEvent<HTMLElement>) => {
          onDrop?.(e);
          drop(e);
        }}
        {...rest}
      >
        {field}
        {first && (
          <span className="ui-file-upload__file">
            {uiIcon('file')}
            <span>
              {first.name}
              {shown.length > 1 && ` 외 ${shown.length - 1}개`}
            </span>
            <i>{sizeOf(first.size)}</i>
            <button
              type="button"
              aria-label={`${first.name} 빼기`}
              disabled={disabled}
              onClick={() => {
                refocus.current = document.activeElement;
                picked.current = null;
                if (files === undefined) setOwn([]);
                onRemove?.();
              }}
            >
              {uiIcon('close', 's')}
            </button>
          </span>
        )}
      </div>
    );
  return (
    <label
      className={cx('ui-file-upload', className)}
      {...dataProps({ state: over ? 'dragover' : state, disabled: String(disabled) })}
      onDragOver={(e: DragEvent<HTMLElement>) => {
        onDragOver?.(e);
        e.preventDefault();
        if (disabled) e.dataTransfer.dropEffect = 'none';
        else setOver(true);
      }}
      onDragLeave={(e: DragEvent<HTMLElement>) => {
        onDragLeave?.(e);
        setOver(false);
      }}
      onDrop={(e: DragEvent<HTMLElement>) => {
        onDrop?.(e);
        setOver(false);
        drop(e);
      }}
      {...rest}
    >
      {field}
      {uiIcon('upload')}
      <span className="ui-file-upload__text">
        {label ?? (
          <>
            끌어다 놓거나 <u>{folder ? '폴더' : '파일'} 고르기</u>
          </>
        )}
      </span>
      {hint !== undefined && <span className="ui-file-upload__hint">{hint}</span>}
    </label>
  );
}
