/* Figma 변수 (docs/SPEC.md, "Figma 변수"): the project's values as Figma variables, one collection per group, and 복사
   for the JSON an agent writes from. */
import { Accordion } from '../components/accordion/Accordion';
import { Badge } from '../components/badge/Badge';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { Tag } from '../components/tag/Tag';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { api } from '../lib/program/api';
import { groups } from '../lib/program/session';
import { useLoad } from '../lib/program/use-load';
import { copyText } from '../lib/ui/copy';
import { uiIcon } from '../lib/ui/react';
import { UI } from '../lib/ui/ui';
import { Failed, Reading, ScreenHead, type ScreenProps } from './ProgramScreen';

const types = { COLOR: '색', FLOAT: '숫자', STRING: '글' };

export default function FigmaVariables({ open, ask }: ScreenProps) {
  const project = open.project.id;
  const { data, error, again } = useLoad(
    () => api.get_figma_variables({ project }),
    `${project} ${open.values.map((v) => v.name + v.value).join()}`,
  );
  const count = data?.reduce((n, c) => n + c.variables.length, 0) ?? 0;
  const copy = async () => {
    const did = await copyText(JSON.stringify(data, null, 2));
    if (did) UI.toast(`변수 ${count}개를 JSON으로 복사했습니다`, { type: 'success' });
    else UI.toast('복사하지 못했습니다', { type: 'danger' });
  };
  return (
    <>
      <ScreenHead
        action={
          count > 0 && (
            <Button
              variant="primary"
              size="s"
              icon="start"
              iconContent={uiIcon('copy')}
              onClick={() => void copy()}
            >
              복사
            </Button>
          )
        }
      >
        Figma 변수
      </ScreenHead>
      {error ? (
        <Failed error={error} again={again} />
      ) : !data ? (
        <Reading>값을 Figma 변수로 바꾸고 있습니다.</Reading>
      ) : !count ? (
        <FirstUseEmpty
          action={
            <Button
              variant="primary"
              onClick={() => void ask({ kind: 'add-value', group: 'color' })}
            >
              값 추가
            </Button>
          }
        >
          아직 값이 없어 Figma 변수로 바꿀 것이 없습니다.
        </FirstUseEmpty>
      ) : (
        <>
          <Banner
            type="info"
            hasAction="false"
            detail="이 프로그램은 Figma에 직접 연결하지 않습니다. 복사한 JSON을 에이전트에게 주세요."
          >
            에이전트가 자기 Figma 연결로 프로젝트의 Figma 파일에 씁니다
          </Banner>
          {data.map((c, i) => (
            <Accordion
              key={c.name}
              defaultExpanded={i === 0 ? 'true' : 'false'}
              header={
                <>
                  {groups.find((g) => g.id === c.name)?.ko} <code>{c.name}</code>{' '}
                  <Badge tone="neutral">{c.variables.length}</Badge>
                </>
              }
            >
              <Table
                density="compact"
                headerRow={
                  <>
                    <TableHead plain>Figma 이름</TableHead>
                    <TableHead plain>종류</TableHead>
                    <TableHead plain>값</TableHead>
                  </>
                }
              >
                {c.variables.map((v) => (
                  <TableRow key={v.name}>
                    <TableCell>
                      <code>{v.name}</code>
                    </TableCell>
                    <TableCell>{types[v.type]}</TableCell>
                    <TableCell>
                      <span className="screen__value">
                        {v.type === 'COLOR' && (
                          <ValueSwatch kind="color" size="s" value={String(v.value)} />
                        )}
                        {v.alias ? <Tag tone="info">별칭 {v.alias}</Tag> : <code>{v.value}</code>}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </Table>
            </Accordion>
          ))}
        </>
      )}
    </>
  );
}
