import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/content.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { Button } from '../button/Button';

/** Copies a text: the clipboard API where the page may use it, else the old copy command (a page opened from disk).
    Resolves to true only when something was copied. The same steps as the registry's (content.ts). */
async function copyText(text: string): Promise<boolean> {
  const legacy = () => {
    const last = document.activeElement as HTMLElement | null;
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    area.className = 'ui-vh';
    area.style.position = 'fixed';
    area.style.top = '0';
    document.body.append(area);
    area.focus({ preventScroll: true });
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.parentNode?.removeChild(area);
    last?.focus({ preventScroll: true });
    return ok;
  };
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* not allowed here: the old command below */
  }
  return legacy();
}

/** 파일 경로 줄 (File path): where a file or a folder is, in mono, with a copy button and a short note. A long path
    keeps its last name and cuts its folders in the middle. Registry: `file-path` in src/lib/ui/topics/content.ts. */
export interface FilePathProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onCopy'> {
  kind?: 'file' | 'folder';
  /** A shown state, for pictures: hover and focus are the copy button's; copied shows the check. */
  state?: 'default' | 'hover' | 'focus' | 'copied';
  /** The whole path; it is what is copied and the title of the cut line. */
  children: string;
  /** A short note under the path. */
  note?: ReactNode;
  /** Called after a press on the copy button, with whether the path was copied; the host shows its toast. */
  onCopy?: (copied: boolean) => void;
}

export function FilePath({
  kind = 'file',
  state = 'default',
  children: path,
  note,
  onCopy,
  className,
  ...rest
}: FilePathProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const shown = copied ? 'copied' : state;
  const cut = path.replace(/\/$/, '').lastIndexOf('/') + 1;
  const press = async () => {
    const ok = await copyText(path);
    onCopy?.(ok);
    if (!ok) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };
  const done = shown === 'copied';
  return (
    <div className={cx('ui-file-path', className)} {...dataProps({ kind, state: shown })} {...rest}>
      {uiIcon(kind === 'folder' ? 'folder' : 'file')}
      <code className="ui-file-path__path" title={path}>
        <span className="ui-file-path__dir">{path.slice(0, cut)}</span>
        <span className="ui-file-path__name">{path.slice(cut)}</span>
      </code>
      <Button
        variant="ghost"
        size="s"
        icon="only"
        state={state === 'hover' || state === 'focus' ? state : 'default'}
        iconContent={uiIcon(done ? 'check' : 'copy')}
        aria-label={done ? '복사됨' : '경로 복사'}
        onClick={state === 'copied' ? undefined : press}
      />
      {note != null && <span className="ui-file-path__note">{note}</span>}
    </div>
  );
}
