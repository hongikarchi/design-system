/* 변경 미리보기 over the catalogue (docs/SPEC.md, "Change dialog"; ADR-008): what a write would change, file by file,
   before it is written. The write is the catalogue's, on the answer; with sample content it changes no file. */
import { Button } from '../components/button/Button';
import { DiffView } from '../components/diff-view/DiffView';
import { Divider } from '../components/divider/Divider';
import { List, ListItem } from '../components/list/List';
import { Modal } from '../components/modal/Modal';
import { Tag } from '../components/tag/Tag';
import type { ChangeRequest } from '../lib/catalog/project-view';
import { uiIcon } from '../lib/ui/react';

const Files = ({ names }: { names: string[] }) => (
  <List density="compact">
    {names.map((name) => (
      <ListItem key={name} trailing={null}>
        <code>{name}</code>
      </ListItem>
    ))}
  </List>
);

export default function CatalogChange({
  request,
  onAnswer,
}: {
  request: ChangeRequest;
  onAnswer: (write: boolean) => void;
}) {
  const close = () => onAnswer(false);
  return (
    <Modal
      open
      size="l"
      onClose={close}
      header={
        <>
          {request.kind === 'change' ? `변경 미리보기 · ${request.title}` : request.title}{' '}
          <Tag>
            {uiIcon('branch', 's')}
            {request.branch}
          </Tag>
        </>
      }
      footer={
        request.kind === 'in-use' ? (
          <Button variant="secondary" onClick={close}>
            닫기
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={close}>
              취소
            </Button>
            <Button
              variant={request.danger ? 'danger' : 'primary'}
              data-write
              onClick={() => onAnswer(true)}
            >
              쓰기
            </Button>
          </>
        )
      }
    >
      {request.kind === 'in-use' ? (
        <>
          <p>이 부품을 쓰는 곳이 있어 지우지 않았습니다. 쓰는 곳을 먼저 바꾸세요.</p>
          <Files names={request.usedBy} />
        </>
      ) : (
        <>
          <Divider type="label">바뀌는 파일 {request.files.length}</Divider>
          <DiffView files={request.files} layout="unified" />
          {request.also.length > 0 && (
            <>
              <Divider type="label">같이 바뀌는 것 {request.also.length}</Divider>
              <Files names={request.also} />
            </>
          )}
        </>
      )}
    </Modal>
  );
}
