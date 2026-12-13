import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type HTMLAttributes,
  type Ref,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/ai.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** A file attached: its name, its size (bytes, or already written), whether it is a picture, and while it uploads
    how far it has come in percent (left out, it is done). */
export interface AttachedFile {
  name: string;
  size: number | string;
  image?: boolean;
  progress?: number;
}

/** Bytes as the registry writes them, in MB with one decimal. */
const mb = (b: number | string) => (typeof b === 'string' ? b : `${(b / 1048576).toFixed(1)}MB`);

/** 파일 첨부 (File attachment): the question box of an assistant with the files attached above it. Registry:
    `file-attachment` in src/lib/ui/topics/ai.ts. The clip opens the computer's file chooser; files dragged onto the
    box are taken too, and while they are over it the box says 여기에 놓기. Each file is a chip with its size and a
    cross that takes it away; an uploading one has a bar. `className`, `ref`, handlers and `aria-*` go to the root,
    where files are dropped; the question is `value`, `defaultValue` and `onChange` of the text box. */
export interface FileAttachmentProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'onChange' | 'defaultValue'
> {
  /** A shown state, for pictures; on a live screen `dropping` comes from a drag over the box and an uploading
      chip from its file's `progress`. */
  state?: 'default' | 'uploading' | 'dropping';
  /** The files attached. Given, they are controlled; left out, the box keeps the ones chosen or dropped. */
  files?: AttachedFile[];
  /** Called with the files chosen with the clip or dropped on the box. */
  onFiles?: (files: File[]) => void;
  /** Called with the index of the file whose cross is pressed. */
  onRemove?: (index: number) => void;
  /** What may be attached, for the file chooser (`image/*,.pdf`). */
  accept?: string;
  /** The question. Given, it is controlled; left out, the box keeps its own from `defaultValue`. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  ref?: Ref<HTMLDivElement>;
}

export function FileAttachment({
  state = 'default',
  files,
  onFiles,
  onRemove,
  accept,
  value,
  defaultValue,
  onChange,
  placeholder = '파일에 대해 물어보세요',
  className,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop,
  ...rest
}: FileAttachmentProps) {
  const [own, setOwn] = useState<AttachedFile[]>([]);
  const shown = files ?? own;
  const [ownText, setOwnText] = useState(defaultValue ?? '');
  const [depth, setDepth] = useState(0);
  const chooser = useRef<HTMLInputElement>(null);
  const take = (list: FileList | null | undefined) => {
    const got = list ? [...list] : [];
    if (!got.length) return;
    if (files === undefined)
      setOwn((o) => [
        ...o,
        ...got.map((f) => ({ name: f.name, size: f.size, image: f.type.startsWith('image') })),
      ]);
    onFiles?.(got);
  };
  return (
    <div
      className={cx('ui-file-attachment', className)}
      {...dataProps({ state: depth > 0 ? 'dropping' : state })}
      onDragEnter={(e: DragEvent<HTMLDivElement>) => {
        onDragEnter?.(e);
        e.preventDefault();
        setDepth((d) => d + 1);
      }}
      onDragOver={(e: DragEvent<HTMLDivElement>) => {
        onDragOver?.(e);
        e.preventDefault();
      }}
      onDragLeave={(e: DragEvent<HTMLDivElement>) => {
        onDragLeave?.(e);
        setDepth((d) => Math.max(0, d - 1));
      }}
      onDrop={(e: DragEvent<HTMLDivElement>) => {
        onDrop?.(e);
        e.preventDefault();
        setDepth(0);
        take(e.dataTransfer?.files);
      }}
      {...rest}
    >
      <div className="ui-file-attachment__chips">
        {shown.map((f, i) => {
          const uploading = f.progress !== undefined && f.progress < 100;
          return (
            <span
              key={`${f.name}-${i}`}
              className="ui-file-attachment__chip"
              data-state={uploading ? 'uploading' : 'done'}
            >
              {uiIcon(f.image ? 'image' : 'file')}
              <span className="ui-file-attachment__name">{f.name}</span>
              <i className="ui-mono">{mb(f.size)}</i>
              <button
                type="button"
                aria-label={`${f.name} 빼기`}
                onClick={() => {
                  if (files === undefined) setOwn((o) => o.filter((_, j) => j !== i));
                  onRemove?.(i);
                }}
              >
                {uiIcon('close')}
              </button>
              {uploading && (
                <span
                  className="ui-file-attachment__bar"
                  style={{ '--_at': `${f.progress}%` } as HTMLAttributes<HTMLSpanElement>['style']}
                ></span>
              )}
            </span>
          );
        })}
      </div>
      <textarea
        rows={1}
        aria-label="질문"
        placeholder={placeholder}
        value={value ?? ownText}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
          if (value === undefined) setOwnText(e.target.value);
          onChange?.(e.target.value);
        }}
      />
      <div className="ui-file-attachment__foot">
        <button
          type="button"
          className="ui-file-attachment__add"
          aria-label="파일 붙이기"
          onClick={() => chooser.current?.click()}
        >
          {uiIcon('paperclip')}
        </button>
        <input
          ref={chooser}
          type="file"
          className="ui-vh"
          tabIndex={-1}
          aria-hidden="true"
          multiple
          accept={accept}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            take(e.target.files);
            e.target.value = '';
          }}
        />
        <span className="ui-file-attachment__hint">끌어다 놓아도 됩니다</span>
      </div>
      <span className="ui-file-attachment__drop" aria-hidden="true">
        {uiIcon('upload')}여기에 놓기
      </span>
    </div>
  );
}
