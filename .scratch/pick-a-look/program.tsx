/* The four steps of issue #750 drawn in the program's own frame, out of its own parts. Drawings, not the function:
   draw.ts loads this into the catalogue's page (sample content) and names the step in window.lookStep. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Banner } from '../../src/components/banner/Banner';
import { Box } from '../../src/components/box/Box';
import { Button } from '../../src/components/button/Button';
import { Icon } from '../../src/components/icon/Icon';
import { KeyValueList } from '../../src/components/key-value-list/KeyValueList';
import { SegmentedControl } from '../../src/components/segmented-control/SegmentedControl';
import { Tag } from '../../src/components/tag/Tag';
import { UI } from '../../src/lib/ui/ui';
import './program.css';

const PROJECT = '정담 건축';
const looks = [
  { id: 'default', ko: '밝게', line: '흰 판과 가는 회색 선', ground: 'recessed' },
  { id: 'dark', ko: '어둡게', line: '어두운 바탕에 밝은 글자', ground: 'recessed' },
  { id: 'neobrutalism', ko: '네오 브루탈리즘', line: '검은 테두리와 번지지 않는 그림자. 밝은 화면만 있음', ground: 'panels' },
];
const screens = [
  { value: 'overview', label: '개요' },
  { value: 'tasks', label: '할 일' },
  { value: 'task', label: '할 일 하나' },
  { value: 'questions', label: '문의' },
  { value: 'buildings', label: '건물' },
];

/** A page of `w` by `h`, made as small as its place is wide. */
function Shot({ q, title, w = 1280, h = 800 }: { q: string; title: string; w?: number; h?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(0);
  useEffect(() => {
    const seen = new ResizeObserver(() => setWide(box.current!.clientWidth));
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  return (
    <div className="look__shot" ref={box} style={{ height: (wide / w) * h }}>
      {wide > 0 && (
        <iframe
          title={title}
          tabIndex={-1}
          width={w}
          height={h}
          style={{ transform: `scale(${wide / w})` }}
          src={`/.scratch/pick-a-look/screen.html?${q}`}
        />
      )}
    </div>
  );
}
const Screens = ({ value = 'overview' }) => (
  <SegmentedControl aria-label="예시 화면" options={screens} value={value} />
);

function Choose() {
  const samples = [...UI.items.values()].filter((it) => it.themes?.length === 0);
  return (
    <>
      <div className="look__bar">
        <p className="look__line">같은 예시 화면을 모습마다 그렸습니다. 그림을 누르면 크게 봅니다.</p>
        <span className="is-end">
          <Screens />
        </span>
      </div>
      <section className="look__head">
        <h2>프로젝트에 입힐 수 있는 모습 {looks.length}가지</h2>
      </section>
      <div className="look__grid">
        {looks.map((l) => (
          <figure className="look__card" key={l.id}>
            <Shot title={l.ko} q={`look=${l.id}&ground=${l.ground}`} />
            <figcaption>
              <span className="look__name">
                {l.ko}
                {l.id === 'default' && <Tag>{PROJECT}의 지금 모습</Tag>}
              </span>
              <span className="look__line">{l.line}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <section className="look__head">
        <h2>작은 견본만 있는 모습 {samples.length}가지</h2>
        <p className="look__line">이름과 생김새를 알아보는 견본입니다. 프로젝트에는 입힐 수 없습니다.</p>
      </section>
      <div className="look__samples">
        {samples.map((it) => (
          <div className="look__sample" key={it.id}>
            <div inert dangerouslySetInnerHTML={{ __html: (it.stage ?? it.render!)(UI.defaults(it)) }} />
            {it.ko}
          </div>
        ))}
      </div>
    </>
  );
}

function Large() {
  return (
    <>
      <div className="look__bar">
        <Button variant="ghost" icon="start" iconContent={<Icon name="chevron-left" size="s" />}>
          모든 모습
        </Button>
        <span className="look__name">네오 브루탈리즘</span>
        <Screens value="tasks" />
        <span className="is-end">
          <Button variant="secondary">이전: 어둡게</Button>
          <Button variant="secondary">다음: 밝게</Button>
          <Button variant="primary">내 프로젝트에서 미리 보기</Button>
        </span>
      </div>
      <Shot title="네오 브루탈리즘" q="look=neobrutalism&ground=panels&screen=tasks" w={1440} h={818} />
    </>
  );
}

const Side = ({ name, children }: { name: string; children: ReactNode }) => (
  <figure className="look__card">
    <figcaption className="look__name">{name}</figcaption>
    {children}
  </figure>
);

function Before() {
  return (
    <>
      <div className="look__bar">
        <Button variant="ghost" icon="start" iconContent={<Icon name="chevron-left" size="s" />}>
          네오 브루탈리즘
        </Button>
        <Screens />
        <span className="is-end">
          <Button variant="secondary">취소</Button>
          <Button variant="primary">프로젝트에 저장</Button>
        </span>
      </div>
      <Banner type="info" ground="tinted" hasAction="false" closable="false">
        아직 저장하지 않았습니다. 프로젝트 파일은 그대로입니다.
      </Banner>
      <div className="look__pair">
        <Side name="지금: 밝게">
          <Shot title="지금" q="look=default" />
        </Side>
        <Side name="저장한 뒤: 네오 브루탈리즘">
          <Shot title="저장한 뒤" q="look=neobrutalism" />
        </Side>
      </div>
      <Box className="look__what" content="text" heading="저장하면 바뀌는 파일 1개" rule="none">
        <KeyValueList
          items={[
            { label: 'index.html', value: '첫머리 한 줄에 모습의 이름을 적습니다.' },
            { label: '그대로인 것', value: '화면 코드, 부품, 색과 글자 값 파일' },
            { label: '따로 고칠 것', value: '메뉴와 판에 두르는 검은 테두리는 화면 코드에서 켭니다. 이 저장으로는 생기지 않습니다.' },
          ]}
        />
      </Box>
    </>
  );
}

function After() {
  return (
    <>
      <div className="look__bar">
        <Screens />
        <span className="is-end">
          <Button variant="secondary">활동에서 변경 내용 보기</Button>
          <Button variant="secondary">다른 모습 보기</Button>
        </span>
      </div>
      <Banner type="success" ground="tinted" hasAction="false" closable="false">
        {PROJECT}에 네오 브루탈리즘을 입혔습니다. 파일 1개가 바뀌었습니다.
      </Banner>
      <Box className="look__what" content="text" heading="한 일" rule="none">
        <KeyValueList
          items={[
            { label: 'index.html', value: '첫머리 한 줄에 모습의 이름을 적었습니다.' },
            { label: '브랜치', value: 'main. 아직 커밋하지 않았습니다.' },
          ]}
        />
      </Box>
      <Shot title="지금 모습" q="look=neobrutalism" w={1440} h={680} />
    </>
  );
}

const steps = { choose: Choose, large: Large, before: Before, after: After };
const Step = steps[(window as unknown as { lookStep: keyof typeof steps }).lookStep];
const app = document.getElementById('app')!;
app.classList.add('no-side', 'no-aside');
/* the new place in the rail, and the bar as it says where one is */
for (const b of app.querySelectorAll('.rail__b')) b.setAttribute('aria-pressed', 'false');
app
  .querySelector('[data-screen-go]')!
  .insertAdjacentHTML('beforebegin', `<button type="button" class="rail__b" aria-pressed="true" title="모습">${UI.icon('shapes')}</button>`);
app.dataset.screen = 'looks';
document.getElementById('barProj')!.textContent = PROJECT;
document.getElementById('crumb')!.innerHTML = '<b>모습</b>';
const place = document.createElement('div');
place.id = 'look';
document.getElementById('canvas')!.append(place);
createRoot(place).render(<Step />);
