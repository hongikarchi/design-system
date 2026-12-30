/* What the program shows in the middle in place of the cards (docs/SPEC.md, "Screens"): the screen chosen in the rail,
   or, for the whole project, that it is being read, that it cannot be read, or the ways in when it has no design
   system yet. */
import type { ReactNode, RefObject } from 'react';
import { Button } from '../components/button/Button';
import { ErrorState } from '../components/error-state/ErrorState';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { Skeleton } from '../components/skeleton/Skeleton';
import { steps, type Ask, type CatalogControl, type ScreenId } from '../lib/catalog/project-view';
import { api, type ApiError, type CodeValue } from '../lib/program/api';
import { useLoad } from '../lib/program/use-load';
import { getSession, readAgain, type OpenProject } from '../lib/program/session';
import Activity from './Activity';
import FigmaVariables from './FigmaVariables';
import FromCode, { kinds } from './FromCode';
import Looks from './Looks';
import ProjectMap from './ProjectMap';

export interface ScreenProps {
  open: OpenProject;
  control: RefObject<CatalogControl | null>;
  ask(what: Ask): Promise<boolean>;
  /** The right column, for what a screen says of its chosen row. */
  aside: HTMLElement | null;
}

/** A screen's main action at the right, beside its note or over its tabs. The bar above says the title, so here it is
    only for a screen reader. */
export function ScreenHead({
  children,
  action,
  note,
}: {
  children: ReactNode;
  action?: ReactNode;
  note?: ReactNode;
}) {
  const title = <h2 className="ui-vh">{children}</h2>;
  if (!action && !note) return title;
  return (
    <header className="screen__head" data-over={note ? undefined : ''}>
      {title}
      {note && <p className="screen__note">{note}</p>}
      {action}
    </header>
  );
}

/** Grey bars where the answer will stand. */
export function Reading({ children }: { children: ReactNode }) {
  return (
    <div className="screen__stack">
      <p>{children}</p>
      <Skeleton shape="text" />
      <Skeleton shape="block" aria-hidden />
      <Skeleton shape="block" aria-hidden />
      <Skeleton shape="text" aria-hidden />
    </div>
  );
}

/** Why something could not be read, and the way on ("Errors and limits"). */
export function Failed({
  error,
  again,
  children,
}: {
  error: ApiError;
  again: () => void;
  children?: ReactNode;
}) {
  const more: Partial<Record<ApiError['code'], string>> = {
    root_missing: '옮겼거나 지웠다면 제자리에 돌려놓고 다시 보세요.',
    unreadable_file: '이 줄의 괄호나 세미콜론을 고친 뒤 다시 보세요.',
    project_not_found: '연결이 끊겼을 수 있습니다.',
  };
  return (
    <ErrorState
      layout="stack"
      cause={error.list.length ? <code>{error.list.join(', ')}</code> : undefined}
      action={
        <>
          {error.code !== 'project_not_found' && (
            <Button variant="primary" onClick={again}>
              다시 보기
            </Button>
          )}
          {children}
        </>
      }
    >
      {error.message} {more[error.code]}
    </ErrorState>
  );
}

/** The ways into a project with no design system (SPEC, "개요"): one recommended, with its reason, the others under it. */
function WaysIn({ open, control, ask }: ScreenProps) {
  const project = open.project.id;
  const preset = getSession().preset;
  const found = useLoad(() => api.list_code_values({ project }), project);
  const values = (found.data?.values ?? []).filter((v) => !v.in_script);
  const fromCode = values.length > 0;
  const files = new Set(values.flatMap((v) => v.where.map((w) => w.replace(/:\d+$/, '')))).size;
  const withPreset = async () => {
    if (!preset || !(await ask({ kind: 'preset', name: preset.name }))) return;
    await ask({
      kind: 'write',
      title: `프리셋 전체 적용: ${preset.name}`,
      ...steps(api.create_design_system, { project, preset: preset.id }),
    });
  };
  const empty = () =>
    void ask({
      kind: 'write',
      title: '빈 디자인 시스템 만들기',
      ...steps(api.create_design_system, { project }),
    });
  const others = [
    [
      '기존 값 파일 연결',
      '색과 크기를 모아 둔 CSS 파일이 따로 있을 때',
      '파일 지정하기',
      () => control.current?.openScreen('map'),
    ] as const,
    ...(fromCode && preset
      ? [
          [
            '사무실 프리셋으로 시작',
            '새 프로젝트에 사무실의 색·글꼴·부품을 함께 가져올 때',
            '프리셋 보기',
            withPreset,
          ] as const,
        ]
      : []),
    ['빈 채로 시작', '색과 크기를 하나씩 직접 정할 때', '빈 채로 만들기', empty] as const,
  ];
  if (found.error) return <Failed error={found.error} again={found.again} />;
  if (!found.data) return <Reading>코드를 읽고 어떻게 시작할지 고르고 있습니다.</Reading>;
  return (
    <div className="screen__start">
      <section className="screen__stack">
        <h2 className="screen__title">
          {fromCode ? '코드에 있는 값으로 시작하세요' : '사무실 프리셋으로 시작하세요'}
        </h2>
        <p>
          {fromCode
            ? `Git에 등록된 파일 ${files}개에서 쓰던 값을 찾았습니다.`
            : 'Git에 등록된 파일에서 색과 크기를 찾지 못했습니다. 프리셋은 사무실의 색·글꼴·부품을 모아 둔 묶음입니다.'}
        </p>
      </section>
      {fromCode && (
        <div className="screen__box screen__found">
          {(Object.keys(kinds) as CodeValue['kind'][]).map((kind) => {
            const these = values.filter((v) => v.kind === kind);
            if (!these.length) return null;
            const shown = [...these]
              .sort((a, b) => b.where.length - a.where.length)
              .slice(0, kind === 'color' ? 8 : 5);
            if (kind !== 'color') shown.sort((a, b) => parseFloat(a.value) - parseFloat(b.value));
            return (
              <div key={kind} className="screen__kind-row">
                <b>{kinds[kind]}</b>
                <span className="screen__value">
                  {shown.map((v) => (
                    <ValueSwatch key={v.value} kind={kind} size="s" value={v.value} />
                  ))}
                </span>
                <span>{these.reduce((n, v) => n + 1 + (v.near?.length ?? 0), 0)}가지</span>
              </div>
            );
          })}
        </div>
      )}
      <div>
        {fromCode ? (
          <Button variant="primary" onClick={() => control.current?.openScreen('from-code')}>
            넣을 값 고르기
          </Button>
        ) : (
          preset && (
            <Button variant="primary" onClick={withPreset}>
              프리셋 보기
            </Button>
          )
        )}
      </div>
      <section className="screen__stack">
        <h3 className="screen__sub">다른 방법</h3>
        <div className="screen__box">
          {others.map(([title, when, label, go]) => (
            <div className="screen__way" key={title}>
              <div>
                <b>{title}</b>
                <p className="screen__note">{when}</p>
              </div>
              <Button variant="secondary" size="s" onClick={() => go()}>
                {label}
              </Button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function ProgramScreen({
  screen,
  ...props
}: ScreenProps & { screen: ScreenId | null }) {
  const { open, control, ask } = props;
  if (open.state === 'loading') return <Reading>프로젝트를 읽고 있습니다.</Reading>;
  if (open.state === 'failed')
    return (
      <Failed error={open.error!} again={() => void readAgain()}>
        {open.error!.code === 'root_missing' && (
          <Button
            variant="secondary"
            onClick={() =>
              void ask({ kind: 'unlink', project: open.project }).then(
                (did) => did && control.current?.openProject(null),
              )
            }
          >
            연결 끊기
          </Button>
        )}
        {open.error!.code === 'project_not_found' && (
          <Button variant="primary" onClick={() => control.current?.chooseProject()}>
            프로젝트 고르기
          </Button>
        )}
      </Failed>
    );
  if (screen === 'from-code') return <FromCode {...props} />;
  if (screen === 'map' && !open.details)
    return <Reading>디자인 파일 위치를 읽고 있습니다.</Reading>;
  if (screen === 'map') return <ProjectMap {...props} />;
  if (screen === 'activity') return <Activity {...props} />;
  if (open.state === 'locked') return <WaysIn {...props} />;
  if (screen === 'looks') return <Looks {...props} />;
  return screen === 'figma' ? <FigmaVariables {...props} /> : null;
}
