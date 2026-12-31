/* 화면 비교 (docs/SPEC.md, "화면 비교"): after a write of create_values_from_code, each HTML page it changed is opened as
   it was and as it is, and every element's computed style and box compared (src/lib/program/compare.ts). What differs
   where a value was merged is expected; anything else is said. The pages have an address of their own, so they are not
   read from here: each tells what it is (contracts/measure.js). */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../components/button/Button';
import { List, ListItem } from '../components/list/List';
import { ProgressBar } from '../components/progress-bar/ProgressBar';
import { undoAsk } from '../lib/catalog/project-view';
import type { Measured } from '../../contracts/measure.js';
import { api } from '../lib/program/api';
import { differences, measuredOf, type Difference } from '../lib/program/compare';
import type { CompareTarget } from '../lib/program/compare-target';
import { ScreenHead, type ScreenProps } from './ProgramScreen';

/** The width the pages are opened at. */
const WIDTH = 1280;
/** The close-ups shown of a page. */
const CLOSE = 3;
/** How tall a page is shown that does not tell. */
const HEIGHT = 900;
/** How long a page that has loaded may take to answer at all, and then until its fonts are there and it is read. */
const ANSWERS = 5_000;
const READS = 30_000;
/** What a page may do in its frame: run its scripts, at the origin it has. Both together are right only because that
    origin is another one than the program's; never where the two are one. */
const SANDBOX = 'allow-scripts allow-same-origin';

interface Page {
  path: string;
  title: string;
  height: number;
  /** Where the pages of this comparison are; null: this one could not be opened. */
  at: string | null;
  /** null: it could not be opened, or does not tell what it is. */
  found: Difference[] | null;
  expected: boolean;
}

const pageAddress = (at: string, t: CompareTarget, when: 'before' | 'now', path: string) =>
  `${at}/${encodeURIComponent(t.project)}/${encodeURIComponent(t.id)}/${when}/${path
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;

/** A page opened out of sight, once it has loaded and its fonts are there: what it tells of itself, or null when it does
    not. Its frame goes into `frames`, also when it cannot be opened, for the caller to take away. */
function opened(
  address: string,
  root: string,
  frames: HTMLIFrameElement[],
): Promise<Measured | null> {
  return new Promise((done, failed) => {
    const { origin } = new URL(address);
    const properties = new Set(getComputedStyle(document.body));
    const frame = document.createElement('iframe');
    let late: ReturnType<typeof setTimeout> | undefined;
    const end = () => {
      clearTimeout(late);
      frame.onload = null;
      window.removeEventListener('message', hear);
    };
    const wait = (longest: number) => {
      clearTimeout(late);
      late = setTimeout(() => {
        end();
        done(null);
      }, longest);
    };
    const hear = ({ source, origin: from, data }: MessageEvent<unknown>) => {
      if (source !== frame.contentWindow || from !== origin) return;
      if (data === 'here') return wait(READS);
      end();
      if (data === 'gone') failed(new Error(address));
      else done(measuredOf(data, properties));
    };
    window.addEventListener('message', hear);
    frame.setAttribute('sandbox', SANDBOX);
    // hidden, but inside the window: outside of it a page of another origin is given no animation frame to draw in
    frame.style.cssText = `position:fixed;left:0;top:0;width:${WIDTH}px;height:900px;border:0;visibility:hidden`;
    frame.onload = () => {
      wait(ANSWERS);
      frame.contentWindow?.postMessage(root, origin);
    };
    frame.src = address;
    document.body.append(frame);
    frames.push(frame);
  });
}

const hex = (rgb: string) => {
  const m = /^rgba?\((\d+), (\d+), (\d+)\)$/.exec(rgb);
  return m
    ? '#' +
        m
          .slice(1, 4)
          .map((n) => Number(n).toString(16).padStart(2, '0'))
          .join('')
    : rgb;
};
const words: Record<string, string> = {
  'font-size': '글자 크기',
  color: '글자 색',
  'background-color': '배경 색',
  'border-top-color': '선 색',
};
/** The one change of an element worth naming: the size or colour it was given, not what follows from it. */
const named = (d: Difference) =>
  Object.keys(words)
    .map((p) => d.changes.find((c) => c.property === p))
    .find(Boolean) ??
  d.changes.find((c) => /^(padding|margin|gap|row-gap|column-gap)/.test(c.property)) ??
  d.changes[0];

export default function Compare({
  open,
  ask,
  aside,
  write,
  done,
}: ScreenProps & { write: CompareTarget; done(): void }) {
  const [pages, setPages] = useState<Page[]>();
  const [chosen, setChosen] = useState<string>();
  const htmls = write.files.filter((f) => /\.html?$/i.test(f));
  useEffect(() => {
    let gone = false;
    void (async () => {
      const read: Page[] = [];
      // the values that were merged, as the browser writes them
      const merged = new Set(write.shifts.map((s) => s.from));
      const probe = document.createElement('span');
      // read right after each change: not during the 1 ms transition reduced motion gives every element (#510)
      probe.style.setProperty('transition', 'none', 'important');
      document.body.append(probe);
      const forms = new Set<string>();
      for (const from of merged) {
        probe.style.color = '';
        probe.style.color = from;
        if (probe.style.color) forms.add(getComputedStyle(probe).color);
        forms.add(from);
      }
      probe.remove();
      const at = await api.page_address().then(
        ({ port, key }) => `http://${location.hostname}:${port}/${key}`,
        () => null,
      );
      for (const path of htmls) {
        if (gone) return;
        const frames: HTMLIFrameElement[] = [];
        try {
          if (!at) throw new Error('no server');
          const open = (when: 'before' | 'now') =>
            opened(pageAddress(at, write, when, path), pageAddress(at, write, when, ''), frames);
          const before = await open('before');
          const now = await open('now');
          const found = before && now && differences(before.shots, now.shots);
          const shifted = (d: Difference) => d.changes.some((c) => forms.has(c.before));
          const expected = !!found?.every((d) => shifted(d) || (d.moved && found.some(shifted)));
          const told = before ?? now;
          read.push({
            path,
            title: told?.title || path,
            height: Math.min(told?.height ?? HEIGHT, 4000),
            at,
            found,
            expected,
          });
        } catch {
          read.push({ path, title: path, height: 0, at: null, found: null, expected: false });
        } finally {
          frames.forEach((frame) => frame.remove());
        }
        if (!gone) setPages([...read]);
      }
      if (!gone) setPages([...read]);
    })();
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [write.id]);
  const reading = !pages || pages.length < htmls.length;
  const differ = (pages ?? []).filter((p) => p.found?.length);
  const unexpected = differ.filter((p) => !p.expected);
  const failed = (pages ?? []).filter((p) => !p.at);
  const silent = (pages ?? []).filter((p) => p.at && !p.found);
  const page = pages?.find((p) => p.path === chosen) ?? differ[0] ?? pages?.[0];
  const undo = () =>
    void ask(undoAsk(open.project.id, write.id)).then(
      (did) => did && done(),
      () => {},
    );
  const lead = !htmls.length
    ? '바꾼 HTML 쪽이 없어 비교하지 않았습니다. 화면은 프로젝트를 띄워 확인하세요.'
    : reading
      ? '저장 전과 저장 후의 화면을 비교하고 있습니다.'
      : failed.length === htmls.length
        ? '화면을 열지 못해 비교하지 못했습니다. 화면은 프로젝트를 띄워 확인하세요.'
        : failed.length + silent.length === htmls.length
          ? '저장 전과 저장 후의 화면을 눈으로 비교하세요.'
          : unexpected.length
            ? `합치지 않은 곳이 달라진 화면이 ${unexpected.length}개 있습니다.`
            : write.shifts.length
              ? '합친 값 말고는 달라진 곳이 없습니다.'
              : '달라진 곳이 없습니다.';
  return (
    <>
      <ScreenHead
        note={<b>{lead}</b>}
        action={
          <span className="screen__acts">
            <Button size="s" variant="secondary" onClick={undo}>
              저장 전으로 되돌리기
            </Button>
            <Button size="s" variant="primary" onClick={done}>
              마치기
            </Button>
          </span>
        }
      >
        화면 비교
      </ScreenHead>
      {reading && htmls.length > 0 && (
        <ProgressBar type="indeterminate">{`${pages?.length ?? 0} / ${htmls.length}`}</ProgressBar>
      )}
      {failed.length > 0 && !reading && (
        <p className="screen__note">
          열지 못한 화면: <code>{failed.map((p) => p.path).join(', ')}</code>
        </p>
      )}
      {silent.length > 0 && !reading && (
        <p className="screen__note">
          달라진 곳을 찾아 보여 줄 수 없는 화면: <code>{silent.map((p) => p.path).join(', ')}</code>
        </p>
      )}
      {page?.at && <Shown write={write} page={page} at={page.at} />}
      {aside &&
        pages &&
        pages.some((p) => p.at) &&
        createPortal(
          <>
            <div className="insp__head">
              <b>비교한 화면</b>
            </div>
            <div className="insp__body">
              {(
                [
                  [
                    differ.length && differ.every((p) => p.expected)
                      ? '조금 달라진 화면'
                      : '달라진 화면',
                    differ,
                  ],
                  ['눈으로 비교할 화면', silent],
                  ['똑같은 화면', pages.filter((p) => p.found && !p.found.length)],
                ] as const
              ).map(
                ([title, list]) =>
                  list.length > 0 && (
                    <section className="proj__sec" key={title}>
                      <h3>
                        {title} <i>{list.length}</i>
                      </h3>
                      <List density="compact">
                        {list.map((p) => (
                          <ListItem
                            key={p.path}
                            selected={p === page}
                            trailing={null}
                            meta={<span className="ui-mono">{p.path}</span>}
                            onClick={() => setChosen(p.path)}
                          >
                            {p.title}
                          </ListItem>
                        ))}
                      </List>
                    </section>
                  ),
              )}
            </div>
          </>,
          aside,
        )}
    </>
  );
}

/** The chosen page before and after, side by side, the differing elements outlined, then each difference close up. */
function Shown({ write, page, at }: { write: CompareTarget; page: Page; at: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // one of the two columns
    const seen = new ResizeObserver(() =>
      setWidth((el.firstElementChild as HTMLElement | null)?.clientWidth ?? 0),
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const scale = width / WIDTH;
  const found = page.found ?? [];
  /* the elements whose own look changed; the rest only follow them */
  const own = found.filter((d) => d.changes.length);
  /* a close-up shows the changed element alone: what lies outside its box is masked, so that no neighbour is cut
     through, and it is made smaller where it would not fit */
  const PAD = 16;
  const TALL = 160;
  const frame = (when: 'before' | 'now', clip?: Difference['box']) => {
    const [x, y, w, h] = clip ?? [0, 0, WIDTH, page.height];
    const s = clip ? Math.min(1, (width - PAD * 2) / w, (TALL - PAD * 2) / h) : scale;
    const pad = clip ? PAD : 0;
    return (
      <div className="screen__shot" style={{ height: clip ? h * s + PAD * 2 : h * s }}>
        <iframe
          title={`${page.title} ${when === 'before' ? '저장 전' : '저장 후'}`}
          sandbox={SANDBOX}
          src={pageAddress(at, write, when, page.path)}
          tabIndex={-1}
          style={{
            width: WIDTH,
            height: page.height,
            transform: `translate(${pad - x * s}px, ${pad - y * s}px) scale(${s})`,
            ...(clip && {
              clipPath: `inset(${y}px ${WIDTH - x - w}px ${page.height - y - h}px ${x}px)`,
            }),
          }}
        />
        {!clip &&
          own.map((d) => (
            <i
              key={d.path}
              style={{
                left: d.box[0] * s,
                top: d.box[1] * s,
                width: d.box[2] * s,
                height: d.box[3] * s,
              }}
            />
          ))}
      </div>
    );
  };
  return (
    <>
      <section className="screen__stack">
        <h3 className="screen__sub">
          {page.title} <code className="screen__note">{page.path}</code>
        </h3>
        <div className="screen__pair" ref={box}>
          <figure>
            <figcaption className="screen__note">저장 전</figcaption>
            {width > 0 && frame('before')}
          </figure>
          <figure>
            <figcaption className="screen__note">저장 후</figcaption>
            {width > 0 && frame('now')}
          </figure>
        </div>
      </section>
      {own.slice(0, CLOSE).map((d) => {
        const c = named(d);
        return (
          <section className="screen__stack" key={d.path}>
            <h3 className="screen__sub">
              {d.text ? `‘${d.text}’ ` : ''}
              {c ? (words[c.property] ?? c.property) : ''}{' '}
              {c && (
                <code className="screen__note">
                  {hex(c.before)} → {hex(c.after)}
                </code>
              )}
            </h3>
            <div className="screen__pair">
              {frame('before', d.box)}
              {frame('now', d.box)}
            </div>
          </section>
        );
      })}
    </>
  );
}
