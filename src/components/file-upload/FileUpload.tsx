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

/** Puts files in a file input, which tells nobody by itself. */
const hold = (input: HTMLInputElement, files: File[]) => {
  const held = new DataTransfer();
  files.forEach((f) => held.items.add(f));
  input.files = held.files;
};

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
  /** The words of the empty place; by default 끌어다 놓거나 파일 고르기. Put what is pressed in a `<u>`. */
  label?: ReactNode;
  /** What may be uploaded, under the words (types, size). */
  hint?: ReactNode;
  /** The files shown. Given, they are controlled; left out, the upload keeps the ones chosen or dropped. A form sends
      those that are a `File`; one that is only a name and a size has nothing to send. */
  files?: UploadedFile[];
  /** Called with the files chosen or dropped. */
  onFiles?: (files: File[]) => void;
  /** Called when the cross takes the files away. */
  onRemove?: () => void;
  accept?: string;
  multiple?: boolean;
  name?: string;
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
  const refocus = useRef(false);
  const shown = files ?? own;
  /** Shows these files; controlled, the input goes back to the ones the page shows. */
  const take = (got: File[]) => (files === undefined ? setOwn(got) : redraw());
  useEffect(() => {
    /* the input holds what is shown: that is what a form sends */
    const el = input.current!;
    const real = shown.filter((f) => f instanceof File);
    if (real.length) hold(el, real);
    else el.value = '';
    /* the cross is gone once the file is taken away: the focus goes to the file input that comes back */
    if (refocus.current && !el.hidden) {
      refocus.current = false;
      el.focus();
    }
    /* the form empties the input after the event, if nobody holds it back */
    const { form } = el;
    const reset = (e: Event) => setTimeout(() => e.defaultPrevented || take([]));
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  });
  const drop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    const got = [...e.dataTransfer.files];
    if (disabled || !got.length) return;
    hold(input.current!, multiple ? got : got.slice(0, 1));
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
      disabled={disabled}
      onChange={(e: ChangeEvent<HTMLInputElement>) => {
        const got = [...e.target.files!];
        if (!got.length) return;
        take(got);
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
                refocus.current = true;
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
            끌어다 놓거나 <u>파일 고르기</u>
          </>
        )}
      </span>
      {hint !== undefined && <span className="ui-file-upload__hint">{hint}</span>}
    </label>
  );
}
