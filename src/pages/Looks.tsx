/* 모습 (docs/SPEC.md, "The look of a project"): the looks a project can wear, each on the same example screens
   (src/pages/Screens.tsx) in the project's own values. Four steps: every look, one large, before saving, after saving.
   Only the third asks the server, and only its 프로젝트에 저장 writes. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Banner } from '../components/banner/Banner';
import { Box } from '../components/box/Box';
import { Button } from '../components/button/Button';
import { ButtonLoading } from '../components/button-loading/ButtonLoading';
import { Icon } from '../components/icon/Icon';
import { KeyValueList } from '../components/key-value-list/KeyValueList';
import { SegmentedControl } from '../components/segmented-control/SegmentedControl';
import { Select } from '../components/select/Select';
import { Skeleton } from '../components/skeleton/Skeleton';
import { Tag } from '../components/tag/Tag';
import { THEMES } from '../lib/catalog/chrome';
import { undoAsk } from '../lib/catalog/project-view';
import { api, type ApiError, type Preview } from '../lib/program/api';
import { asApiError, readAgain } from '../lib/program/session';
import { useUndo } from '../lib/program/undo-ends';
import { noteWords } from '../lib/program/words';
import { UI } from '../lib/ui/ui';
import { ChangedFiles } from './ChangedFiles';
import type { ScreenProps } from './ProgramScreen';

const lines: Record<string, string> = {
  default: '흰 판과 가는 회색 선',
  dark: '어두운 바탕에 밝은 글자',
  neobrutalism: '검은 테두리와 번지지 않는 그림자. 밝은 화면만 있음',
  bento: '회색 바탕의 둥근 칸과 검은 칸 하나. 밝은 화면만 있음',
};
const nameOf = (look: string) => THEMES.find((t) => t.id === look)?.ko ?? look;
const beside = (look: string, by: number) =>
  THEMES[(THEMES.findIndex((t) => t.id === look) + by + THEMES.length) % THEMES.length]!.id;
const fileOf = (look: string) => `src/tokens/ui/themes/${look}.css`;
const examples = [
  { value: 'overview', label: '개요' },
  { value: 'tasks', label: '할 일' },
  { value: 'task', label: '할 일 하나' },
  { value: 'questions', label: '문의' },
  { value: 'buildings', label: '건물' },
  { value: 'figures', label: '지표' },
];
/** What a write does to a file, before it and after it. */
const deed = (path: string, change: string, look: string): [string, string] => {
  if (path === 'index.html')
    return look === 'default'
      ? ['첫머리 한 줄에서 모습의 이름을 지웁니다.', '첫머리 한 줄에서 모습의 이름을 지웠습니다.']
      : ['첫머리 한 줄에 모습의 이름을 적습니다.', '첫머리 한 줄에 모습의 이름을 적었습니다.'];
  if (path === fileOf(look))
    return change === 'added'
      ? ['이 모습의 파일을 새로 넣습니다.', '이 모습의 파일을 새로 넣었습니다.']
      : ['이 모습의 파일을 새 버전으로 바꿉니다.', '이 모습의 파일을 새 버전으로 바꿨습니다.'];
  if (path === 'design-system.json')
    return ['가져온 파일을 기록합니다.', '가져온 파일을 기록했습니다.'];
  return [
    '이 모습에 필요한 값과 파일을 불러오는 줄을 넣습니다.',
    '이 모습에 필요한 값과 파일을 불러오는 줄을 넣었습니다.',
  ];
};
const deeds = (files: Preview['files'], look: string, done: 0 | 1) =>
  files.map((f) => ({
    label: <code>{f.path}</code>,
    value: deed(f.path, f.change, look)[done],
  }));

type Step =
  | { at: 'choose' }
  | { at: 'large'; look: string }
  | { at: 'before'; look: string }
  | { at: 'after'; look: string; id: string; time: string; made: Preview };

/** An example screen of `w` by `h`, made as small as its place is wide: a picture, nothing in it answers. */
function Shot({
  title,
  src,
  w = 1280,
  h = 800,
}: {
  title: string;
  src: string;
  w?: number;
  h?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(0);
  useEffect(() => {
    const seen = new ResizeObserver(() => box.current && setWide(box.current.clientWidth));
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  return (
    <div
      className="screen__shot"
      role="img"
      aria-label={title}
      ref={box}
      style={{ aspectRatio: `${w} / ${h}` }}
    >
      {wide > 0 && (
        <iframe
          key={src}
          title={title}
          inert
          tabIndex={-1}
          width={w}
          height={h}
          style={{ transform: `scale(${wide / w})` }}
          src={src}
        />
      )}
    </div>
  );
}

export default function Looks({ open, control, ask }: ScreenProps) {
  const project = open.project.id;
  const [step, setStep] = useState<Step>({ at: 'choose' });
  const [example, setExample] = useState('overview');
  const title = useRef<HTMLHeadingElement>(null);
  const place = `${step.at} ${'look' in step ? step.look : ''}`;
  const was = useRef(place);
  useEffect(() => {
    /* what was pressed is gone: a reader goes on from the new step's title */
    if (was.current === place) return;
    was.current = place;
    title.current?.focus({ preventScroll: true });
    title.current?.closest('.canvas')?.scrollTo(0, 0);
  }, [place]);
  const src = (look: string) => {
    const query = new URLSearchParams({ theme: look, project });
    if (example === 'tasks') query.set('view', 'board');
    const sample = new URLSearchParams(location.search).get('sample');
    if (sample !== null) query.set('sample', sample);
    return `/screens/${example}?${query}`;
  };
  const props: StepProps = {
    open,
    control,
    ask,
    src,
    go: setStep,
    pick: (
      <SegmentedControl
        aria-label="예시 화면"
        options={examples}
        value={example}
        onChange={setExample}
      />
    ),
  };
  const said = {
    choose: '모습',
    large: '크게 보기',
    before: '저장 전 미리보기',
    after: '저장한 뒤',
  }[step.at];
  return (
    <>
      <h2 className="ui-vh" tabIndex={-1} ref={title}>
        {'look' in step ? `${said}: ${nameOf(step.look)}` : said}
      </h2>
      {step.at === 'choose' ? (
        <Choose {...props} />
      ) : step.at === 'large' ? (
        <Large {...props} look={step.look} />
      ) : step.at === 'before' ? (
        <Before {...props} look={step.look} />
      ) : (
        <After {...props} did={step} />
      )}
    </>
  );
}

interface StepProps extends Pick<ScreenProps, 'open' | 'control' | 'ask'> {
  /** The address of the example screen in a look. */
  src(look: string): string;
  go(step: Step): void;
  /** Which example screen the pictures show. */
  pick: ReactNode;
}

function Choose({ open, src, go, pick }: StepProps) {
  const samples = [...UI.items.values()].filter((it) => it.themes?.length === 0);
  return (
    <>
      <div className="look__bar">
        <p>같은 예시 화면을 모습마다 그렸습니다. 그림을 누르면 크게 봅니다.</p>
        <div className="screen__acts">{pick}</div>
      </div>
      <h3 className="look__name">프로젝트에 입힐 수 있는 모습 {THEMES.length}가지</h3>
      <div className="look__grid">
        {THEMES.map(({ id, ko }) => (
          <figure className="look__card" key={id} data-look={id}>
            <Shot title={`${ko} 그림`} src={src(id)} />
            <figcaption>
              <span className="look__name">
                <button type="button" onClick={() => go({ at: 'large', look: id })}>
                  {ko}
                </button>
                {open.details?.look?.id === id && <Tag>{open.project.name}의 지금 모습</Tag>}
              </span>
              <span>{lines[id]}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <section>
        <h3 className="look__name">작은 견본만 있는 모습 {samples.length}가지</h3>
        <p>이름과 생김새를 알아보는 견본입니다. 프로젝트에는 입힐 수 없습니다.</p>
      </section>
      <ul className="look__samples">
        {samples.map((it) => (
          <li key={it.id}>
            <div
              inert
              dangerouslySetInnerHTML={{ __html: (it.stage ?? it.render!)(UI.defaults(it)) }}
            />
            {it.ko}
          </li>
        ))}
      </ul>
    </>
  );
}

const Back = ({ to, children }: { to(): void; children: ReactNode }) => (
  <Button
    variant="ghost"
    icon="start"
    iconContent={<Icon name="chevron-left" size="s" />}
    onClick={to}
  >
    {children}
  </Button>
);

function Large({ look, src, go, pick }: StepProps & { look: string }) {
  const [before, after] = [beside(look, -1), beside(look, 1)];
  return (
    <>
      <div className="look__bar">
        <Back to={() => go({ at: 'choose' })}>모든 모습</Back>
        <b className="look__name">{nameOf(look)}</b>
        {pick}
        <div className="screen__acts">
          <Button variant="secondary" onClick={() => go({ at: 'large', look: before })}>
            이전: {nameOf(before)}
          </Button>
          <Button variant="secondary" onClick={() => go({ at: 'large', look: after })}>
            다음: {nameOf(after)}
          </Button>
          <Button variant="primary" onClick={() => go({ at: 'before', look })}>
            내 프로젝트에서 미리 보기
          </Button>
        </div>
      </div>
      <Shot title={`${nameOf(look)} 그림`} src={src(look)} w={1440} h={818} />
    </>
  );
}

function Before({ open, look, src, go, pick }: StepProps & { look: string }) {
  const project = open.project.id;
  const [made, setMade] = useState<Preview>();
  const [error, setError] = useState<ApiError>();
  const [saving, setSaving] = useState(false);
  /* the value file, once the operation asked which */
  const [file, setFile] = useState<string>();
  const turn = useRef(0);
  const input = { project, look, ...(file && { file }) };
  const make = () => {
    const mine = (turn.current += 1);
    setMade(undefined);
    setError(undefined);
    api.update_look({ ...input, dry_run: true }).then(
      (p) => mine === turn.current && setMade(p),
      (e: unknown) => {
        if (mine !== turn.current) return;
        const why = asApiError(e);
        setError(why);
        if (why.code === 'file_required') setFile(why.list[0]);
      },
    );
  };
  useEffect(() => {
    make();
    return () => {
      turn.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const save = async () => {
    const mine = turn.current;
    setSaving(true);
    try {
      await api.update_look({ ...input, preview: made!.preview });
      const time = new Date().toISOString();
      await readAgain();
      if (mine === turn.current) go({ at: 'after', look, id: made!.preview, time, made: made! });
    } catch (e) {
      if (mine !== turn.current) return;
      setSaving(false);
      setError(asApiError(e));
    }
  };
  const now = open.details?.look?.id;
  const back = () => go({ at: 'large', look });
  const choosing = error?.code === 'file_required';
  const gone = error?.code === 'preview_stale' || error?.code === 'preview_unknown';
  const byHand = error?.code === 'page_by_hand';
  const nothing = made?.files.length === 0;
  return (
    <>
      <div className="look__bar">
        <Back to={back}>{nameOf(look)}</Back>
        {pick}
        <div className="screen__acts">
          <Button variant="secondary" disabled={saving} onClick={back}>
            취소
          </Button>
          {gone || choosing ? (
            <Button variant="primary" onClick={make}>
              {choosing ? '미리보기' : '다시 미리보기'}
            </Button>
          ) : (
            !error &&
            !nothing && (
              <ButtonLoading
                variant="primary"
                state={saving ? 'loading' : 'default'}
                busyLabel="저장 중"
                disabled={!made}
                data-write
                onClick={() => void save()}
              >
                프로젝트에 저장
              </ButtonLoading>
            )
          )}
        </div>
      </div>
      {byHand ? (
        <Banner
          type="warn"
          ground="tinted"
          hasAction="false"
          closable="false"
          detail={
            look === 'default' ? (
              <>
                화면을 내보내는 파일의 {'<html>'} 줄에서 <code>data-theme</code>을 직접 지우세요.
              </>
            ) : (
              <>
                화면을 내보내는 파일의 {'<html>'} 줄에 <code>data-theme="{look}"</code>을 직접 적고,
                그 화면이 <code>{fileOf(look)}</code>를 불러오게 하세요.
              </>
            )
          }
        >
          {error.message} 아무것도 저장하지 않았습니다.
        </Banner>
      ) : error && !choosing ? (
        <Banner
          type="danger"
          ground="tinted"
          hasAction="false"
          closable="false"
          detail={error.list.join(', ') || undefined}
        >
          {error.code === 'preview_stale'
            ? '그사이 파일이 바뀌었습니다. 다시 미리 본 뒤 저장하세요.'
            : error.code === 'preview_unknown'
              ? '미리보기 시간이 지났습니다. 다시 미리 본 뒤 10분 안에 저장하세요.'
              : `${error.message} 아무것도 저장하지 않았습니다.`}
        </Banner>
      ) : (
        <Banner type="info" ground="tinted" hasAction="false" closable="false">
          {nothing
            ? '이미 이 모습입니다. 바꿀 파일이 없습니다.'
            : '아직 저장하지 않았습니다. 프로젝트 파일은 그대로입니다.'}
        </Banner>
      )}
      {choosing && (
        <Select
          label="이 모습에 필요한 값을 넣을 파일"
          options={error.list.map((f) => ({ value: f, label: f }))}
          value={file}
          onChange={setFile}
        />
      )}
      <div className="look__grid" data-pair>
        <figure className="look__card">
          <figcaption className="look__name">
            {now ? `지금: ${nameOf(now)}` : '지금 모습은 알 수 없어 밝게로 그렸습니다'}
          </figcaption>
          <Shot title="지금 그림" src={src(now ?? 'default')} />
        </figure>
        <figure className="look__card">
          <figcaption className="look__name">저장한 뒤: {nameOf(look)}</figcaption>
          <Shot title="저장한 뒤 그림" src={src(look)} />
        </figure>
      </div>
      {made && !nothing ? (
        <>
          <Box
            content="text"
            heading={`저장하면 바뀌는 파일 ${made.files.length}개`}
            headingLevel={3}
            rule="none"
          >
            <KeyValueList
              items={[
                ...deeds(made.files, look, 0),
                { label: '그대로인 것', value: '화면 코드와 부품' },
              ]}
            />
            {made.notes.map((note, i) => (
              <p key={i} className="screen__note">
                {noteWords(note)}
              </p>
            ))}
          </Box>
          <ChangedFiles files={made.files} of={{ project, preview: made.preview }} />
        </>
      ) : (
        !error && !made && <Skeleton shape="block" />
      )}
    </>
  );
}

function After({
  open,
  control,
  ask,
  did,
  src,
  go,
  pick,
}: StepProps & { did: Extract<Step, { at: 'after' }> }) {
  const held = useUndo(did.time);
  const { branch } = did.made;
  return (
    <>
      <div className="look__bar">
        {pick}
        <div className="screen__acts">
          {held && (
            <Button
              variant="secondary"
              onClick={() =>
                void ask(undoAsk(open.project.id, did.id)).then(
                  (undone) => undone && go({ at: 'choose' }),
                  () => {},
                )
              }
            >
              저장 전으로 되돌리기
            </Button>
          )}
          <Button variant="secondary" onClick={() => control.current?.openScreen('activity')}>
            활동에서 변경 내용 보기
          </Button>
          <Button variant="secondary" onClick={() => go({ at: 'choose' })}>
            다른 모습 보기
          </Button>
        </div>
      </div>
      <Banner type="success" ground="tinted" hasAction="false" closable="false">
        {open.project.name}의 모습을 바꿨습니다: {nameOf(did.look)}. 파일 {did.made.files.length}
        개가 바뀌었습니다.
      </Banner>
      <Box content="text" heading="한 일" headingLevel={3} rule="none">
        <KeyValueList
          items={[
            ...deeds(did.made.files, did.look, 1),
            {
              label: '브랜치',
              value: `${branch ? `${branch}. ` : ''}아직 커밋하지 않았습니다.`,
            },
            ...(held
              ? [
                  {
                    label: '되돌리기',
                    value: '하루 동안 할 수 있습니다. 그 전에 프로그램을 끄면 할 수 없습니다.',
                  },
                ]
              : []),
          ]}
        />
      </Box>
      <Shot title="지금 모습" src={src(did.look)} w={1440} h={680} />
    </>
  );
}
