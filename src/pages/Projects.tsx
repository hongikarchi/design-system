/* 프로젝트 (Projects): the linked projects (docs/SPEC.md, "프로젝트"). States: `empty` (first use), `unlink` (the
   confirmation of 연결 끊기). */
import { AlertDialog } from '../components/alert-dialog/AlertDialog';
import { Button } from '../components/button/Button';
import { DropdownMenu, DropdownMenuItem } from '../components/dropdown-menu/DropdownMenu';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { Kebab } from '../components/kebab/Kebab';
import { StatusDot } from '../components/status-dot/StatusDot';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { Tag } from '../components/tag/Tag';
import { frameName, go, to, type Place } from '../lib/program/nav';
import { missingProject, openProject, projectOf, projects } from '../lib/program/sample';

export default function Projects({ place }: { place: Place }) {
  const empty = place.state === 'empty';
  /* the row whose 연결 끊기 was pressed; the one whose folder is gone in the picture */
  const unlinking = projects.find((p) => p.id === place.item) ?? missingProject;
  const unlinkingOpen = unlinking.id === projectOf(place).id;
  const fromList = ((history.state as { from?: string } | null)?.from ?? '').startsWith(
    '/app/projects',
  );
  const link = (
    <Button
      variant="primary"
      data-figma="button:link-project"
      {...to({ screen: 'projects', dialog: 'link-project' })}
    >
      프로젝트 연결
    </Button>
  );
  return (
    <>
      <StickyHeader scrolled="false" action={empty ? undefined : link} data-figma="section:title">
        프로젝트
      </StickyHeader>
      {empty ? (
        <FirstUseEmpty action={link} data-figma="section:first-use">
          디자인 시스템을 다룰 저장소 폴더를 연결하세요. 값과 부품을 보고, 바꾸기 전에 바뀔 내용을
          먼저 보여 줍니다.
        </FirstUseEmpty>
      ) : (
        <Table
          density="regular"
          data-figma="table:projects"
          headerRow={
            <>
              <TableHead>이름</TableHead>
              <TableHead>폴더</TableHead>
              <TableHead>구성</TableHead>
              <TableHead>브랜치</TableHead>
              <th aria-label="메뉴" />
            </>
          }
        >
          {projects.map((p) => (
            <TableRow
              key={p.id}
              data-figma={`row:${p.id}`}
              {...to({ screen: 'overview', project: p.id })}
            >
              <TableCell>
                {p.missing && <StatusDot tone="danger">폴더 없음</StatusDot>} {p.name}
              </TableCell>
              <TableCell>
                <code>{p.root}</code>
              </TableCell>
              <TableCell>
                <Tag>{p.layout}</Tag>
              </TableCell>
              <TableCell>
                <code>{p.branch}</code>
              </TableCell>
              <TableCell onClick={(e) => e.stopPropagation()}>
                <DropdownMenu
                  trigger={
                    <Kebab
                      size="s"
                      aria-label={`${p.name} 메뉴`}
                      data-to={frameName({ screen: 'projects', state: 'unlink' })}
                    />
                  }
                  align="end"
                >
                  <DropdownMenuItem
                    onClick={() => go({ screen: 'projects', state: 'unlink', item: p.id })}
                  >
                    연결 끊기
                  </DropdownMenuItem>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </Table>
      )}
      <AlertDialog
        tone="neutral"
        open={place.state === 'unlink'}
        onClose={() => go({ screen: 'projects' }, 'close')}
        title={`${unlinking.name} 연결을 끊을까요?`}
        data-figma="dialog:unlink"
        actions={
          <>
            <Button
              variant="secondary"
              data-figma="button:cancel"
              {...to({ screen: 'projects' }, 'close')}
            >
              취소
            </Button>
            <Button
              variant="primary"
              data-figma="button:unlink"
              {...to(
                /* unlinking the open project leaves 프로젝트 on the first one; another closes back to the list */
                unlinkingOpen
                  ? { screen: 'projects', project: openProject.id }
                  : { screen: 'projects' },
                fromList && !unlinkingOpen ? 'close' : 'replace',
              )}
            >
              연결 끊기
            </Button>
          </>
        }
      >
        목록에서만 빠집니다. 폴더 안의 파일은 바뀌지 않습니다.
      </AlertDialog>
    </>
  );
}
