/* What the program shows in the middle in place of the cards (docs/SPEC.md, "Screens"): the screen chosen in the rail,
   or, for the whole project, that it is being read, that it cannot be read, or the ways in when it has no design
   system yet. */
import type { ReactNode, RefObject } from 'react';
import { Button } from '../components/button/Button';
import { ErrorState } from '../components/error-state/ErrorState';
import { LockedState } from '../components/locked-state/LockedState';
import { Skeleton } from '../components/skeleton/Skeleton';
import { steps, type Ask, type CatalogControl, type ScreenId } from '../lib/catalog/project-view';
import { api, type ApiError } from '../lib/program/api';
import { getSession, readAgain, type OpenProject } from '../lib/program/session';
import Activity from './Activity';
import FigmaVariables from './FigmaVariables';
import FromCode from './FromCode';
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

/** The four ways into a project with no design system (SPEC, "개요"). */
function WaysIn({ open, control, ask }: ScreenProps) {
  const project = open.project.id;
  const preset = getSession().preset;
  return (
    <LockedState
      layout="stack"
      requirement="값과 부품은 디자인 시스템이 생긴 뒤에 바꿀 수 있습니다"
      action={
        <>
          {preset && (
            <Button
              variant="primary"
              onClick={() =>
                void ask({
                  kind: 'write',
                  title: `프리셋 전체 적용: ${preset.name}`,
                  ...steps(api.create_design_system, { project, preset: preset.id }),
                })
              }
            >
              프리셋으로 시작
            </Button>
          )}
          <Button variant="secondary" onClick={() => control.current?.openScreen('map')}>
            대응 파일 만들기
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              void ask({
                kind: 'write',
                title: '빈 디자인 시스템 만들기',
                ...steps(api.create_design_system, { project }),
              })
            }
          >
            빈 디자인 시스템 만들기
          </Button>
          <Button variant="ghost" onClick={() => control.current?.openScreen('from-code')}>
            코드에서 찾기
          </Button>
        </>
      }
    >
      이 프로젝트에는 아직 디자인 시스템이 없습니다
    </LockedState>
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
  if (screen === 'map' && !open.details) return <Reading>대응 파일을 읽고 있습니다.</Reading>;
  if (screen === 'map') return <ProjectMap {...props} />;
  if (screen === 'activity') return <Activity {...props} />;
  if (open.state === 'locked') return <WaysIn {...props} />;
  return screen === 'figma' ? <FigmaVariables {...props} /> : null;
}
