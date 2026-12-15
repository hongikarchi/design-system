/* 설정 (docs/SPEC.md, "설정"): what reaches the program from the AI tools on this PC, which projects name it, the
   program's version and update, and whether it starts with the computer. Registering a tool is AccountSwitch's: this
   screen reads, and points there. */
import { useEffect, useState, type ReactNode } from 'react';
import { Box } from '../components/box/Box';
import { Button } from '../components/button/Button';
import { List, ListItem } from '../components/list/List';
import { Switch } from '../components/switch/Switch';
import { Tag } from '../components/tag/Tag';
import { steps, type Ask } from '../lib/catalog/project-view';
import { api, type AiConnection } from '../lib/program/api';
import {
  inWindow,
  openAccountSwitch,
  setAutostart,
  shellState,
  updateNow,
  type ShellState,
} from '../lib/program/shell';
import { useLoad } from '../lib/program/use-load';
import { Failed, Reading, ScreenHead } from './ProgramScreen';

const Row = ({ title, line, end }: { title: ReactNode; line: ReactNode; end?: ReactNode }) => (
  <ListItem meta={line} action={end}>
    {title}
  </ListItem>
);
const yes = (text: string) => <Tag tone="ok">{text}</Tag>;
/** "오늘 오후 2:05", or with its day when it was not today. */
const when = (iso: string) => {
  const at = new Date(iso);
  const time = at.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  return at.toDateString() === new Date().toDateString()
    ? `오늘 ${time}`
    : `${at.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })} ${time}`;
};

export default function Settings({ ask }: { ask(what: Ask): Promise<boolean> }) {
  const { data, error, again } = useLoad(() => api.get_ai_connection(), 'settings');
  const [shell, setShell] = useState<ShellState>();
  useEffect(() => (inWindow() ? shellState(setShell) : undefined), []);
  const tool = (name: string, t: AiConnection['claude']) =>
    t.installed ? (
      <Row
        title={name}
        line={
          t.skill
            ? `이 PC에 있고, 이 프로그램을 쓰는 방법(design-system 스킬)을 알고 있습니다`
            : '이 PC에 있지만 design-system 스킬이 없습니다. AccountSwitch의 설치 탭에서 넣습니다'
        }
        end={t.skill ? yes('준비됨') : registerButton}
      />
    ) : (
      <Row
        title={name}
        line="이 PC에서 찾지 못했습니다. AccountSwitch의 설치 탭에서 설치합니다"
        end={registerButton}
      />
    );
  const registerButton = inWindow() ? (
    <Button variant="secondary" size="s" onClick={openAccountSwitch}>
      AccountSwitch 열기
    </Button>
  ) : undefined;
  const connect = (id: string, name: string) =>
    void ask({
      kind: 'write',
      title: `AI 연결하기: ${name}`,
      ...steps(api.connect_ai, { project: id }),
    }).then((did) => did && again());
  const check = (
    <Button variant="secondary" size="s" onClick={updateNow}>
      업데이트 확인
    </Button>
  );
  const checked = shell?.checkedAt ? ` · ${when(shell.checkedAt)}에 확인` : '';
  const update: Record<ShellState['update'], [string, ReactNode?]> = {
    idle: ['아직 새 버전을 보지 않았습니다', check],
    checking: ['새 버전이 있는지 보는 중입니다'],
    downloading: [`새 버전 ${shell?.available ?? ''}을 받는 중입니다`],
    current: [`최신 버전입니다${checked}`, check],
    ready: [
      `새 버전 ${shell?.available ?? ''}을 받아 두었습니다. 프로그램을 종료하면 바뀝니다. 지금 바꾸려면 누르세요`,
      <Button variant="primary" size="s" onClick={updateNow}>
        지금 업데이트
      </Button>,
    ],
    unavailable: ['설치하지 않고 쓰는 프로그램이라 스스로 업데이트하지 않습니다'],
    error: [`새 버전이 있는지 보지 못했습니다. 인터넷 연결을 확인하세요${checked}`, check],
    ask: ['새 버전이 있는지 지금 봅니다. 있으면 받을지 묻습니다', check],
  };
  return (
    <>
      <ScreenHead>설정</ScreenHead>
      {error ? (
        <Failed error={error} again={again} />
      ) : !data ? (
        <Reading>AI 연결을 읽고 있습니다.</Reading>
      ) : (
        <div className="screen__stack screen__settings">
          <Box heading="AI 연결">
            <List row="plain" lines="two">
              {tool('Claude Code', data.claude)}
              {tool('Codex', data.codex)}
            </List>
          </Box>
          <Box
            heading="프로젝트마다 AI 연결"
            foot="연결하면 프로젝트의 .mcp.json과 .codex/config.toml에 이 프로그램을 적습니다. 쓰기 전에 바뀌는 내용을 보여 주고, 연결 뒤에는 새 대화를 열어야 합니다."
          >
            <List row="plain" lines="two">
              {data.projects.length ? (
                data.projects.map((p) =>
                  p.claude && p.codex ? (
                    <Row
                      key={p.id}
                      title={p.name}
                      line=".mcp.json과 .codex/config.toml에 적혀 있습니다"
                      end={yes('연결됨')}
                    />
                  ) : (
                    <Row
                      key={p.id}
                      title={p.name}
                      line={`${p.claude ? 'Codex' : p.codex ? 'Claude Code' : 'Claude Code와 Codex'}의 대화에서는 아직 이 프로그램을 쓸 수 없습니다`}
                      end={
                        <Button variant="secondary" size="s" onClick={() => connect(p.id, p.name)}>
                          AI 연결하기
                        </Button>
                      }
                    />
                  ),
                )
              ) : (
                <Row
                  title="연결한 프로젝트가 없습니다"
                  line="프로젝트를 연결하면 여기에 나옵니다"
                />
              )}
            </List>
          </Box>
          {shell ? (
            <>
              <Box heading="버전과 업데이트">
                <List row="plain" lines="two">
                  <Row title="지금 버전" line={shell.version} />
                  <Row
                    title="업데이트"
                    line={update[shell.update][0]}
                    end={update[shell.update][1]}
                  />
                </List>
              </Box>
              <Box heading="시작">
                <List row="plain" lines="two">
                  <Row
                    title={
                      <Switch
                        checked={shell.autostart}
                        onChange={(e) => setAutostart(e.target.checked)}
                      >
                        PC를 켤 때 같이 켜기
                      </Switch>
                    }
                    line="켜면 창 없이 알림 영역에서만 시작합니다. 처음에는 꺼져 있습니다"
                  />
                </List>
              </Box>
            </>
          ) : (
            <Box heading="버전과 업데이트" content="text">
              저장소에서 켠 프로그램입니다. 버전과 업데이트, PC를 켤 때 같이 켜기는 설치한
              프로그램에서 봅니다.
            </Box>
          )}
        </div>
      )}
    </>
  );
}
