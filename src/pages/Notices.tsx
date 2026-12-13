/* The notices that replace every screen of a project (docs/SPEC.md, "States every screen shares"): its folder is gone
   (the address state `root-missing`), a value file or the map cannot be read (`unreadable`), or another error
   (`error`). */
import { Button } from '../components/button/Button';
import { ErrorState } from '../components/error-state/ErrorState';
import { to } from '../lib/program/nav';
import { missingProject } from '../lib/program/sample';

export function RootMissing() {
  return (
    <ErrorState
      layout="stack"
      cause={<code>{missingProject.root}</code>}
      data-figma="section:root-missing"
      action={
        <>
          <Button variant="primary" data-figma="button:read-again" {...to({ screen: 'overview' })}>
            다시 보기
          </Button>
          <Button
            variant="secondary"
            data-figma="button:unlink"
            {...to({ screen: 'projects', state: 'unlink', item: missingProject.id })}
          >
            연결 끊기
          </Button>
        </>
      }
    >
      프로젝트 폴더가 없습니다. 옮겼거나 지웠다면 제자리에 돌려놓고 다시 보세요.
    </ErrorState>
  );
}

export function Unreadable() {
  return (
    <ErrorState
      layout="stack"
      cause={<code>src/tokens/ui/tokens.semantic.css:41</code>}
      data-figma="section:unreadable"
      action={
        <Button variant="primary" data-figma="button:read-again" {...to({ screen: 'overview' })}>
          다시 보기
        </Button>
      }
    >
      값 파일을 읽을 수 없습니다. 이 줄의 괄호나 세미콜론을 고친 뒤 다시 보세요.
    </ErrorState>
  );
}

/** An error with its sentence where it happened and the next step as a button (SPEC, "Errors and limits"):
    `project_not_found` opens 프로젝트. */
export function ErrorNotice() {
  return (
    <ErrorState
      layout="stack"
      cause={<code>project_not_found</code>}
      data-figma="section:error"
      action={
        <Button variant="primary" data-figma="button:projects" {...to({ screen: 'projects' })}>
          프로젝트
        </Button>
      }
    >
      이 프로젝트를 찾을 수 없습니다. 연결이 끊겼을 수 있습니다.
    </ErrorState>
  );
}
