/* 연결 끊기 (docs/SPEC.md, "프로젝트"): a confirmation, since it has no diff to show: no file changes. */
import { AlertDialog } from '../components/alert-dialog/AlertDialog';
import { Button } from '../components/button/Button';
import type { Project } from '../lib/program/api';
import { unlinkProject } from '../lib/program/session';
import type { DialogProps } from './dialog';

export default function UnlinkProject({
  open,
  done,
  refused,
  project,
}: DialogProps & { project: Project }) {
  return (
    <AlertDialog
      tone="neutral"
      open={open}
      onClose={() => done(false)}
      title={`${project.name} 연결을 끊을까요?`}
      actions={
        <>
          <Button variant="secondary" onClick={() => done(false)}>
            취소
          </Button>
          <Button
            variant="primary"
            onClick={() => unlinkProject(project.id).then(() => done(true), refused)}
          >
            연결 끊기
          </Button>
        </>
      }
    >
      목록에서만 빠집니다. 폴더 안의 파일은 바뀌지 않습니다.
    </AlertDialog>
  );
}
