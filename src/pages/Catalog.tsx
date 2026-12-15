/* The catalogue and the program on it (ADR-008): a thin shell. It renders the regions and hands them to
   src/lib/catalog/catalog.ts, which fills and wires them from the registry (src/lib/catalog/registry.ts). Over an open
   project React draws what is not the catalogue's: the screens in the middle (ProgramScreen), what they say of the
   chosen row at the right, and the dialogs. Its stylesheets are listed in catalog.css, imported last: the components
   import some of the same files, and the catalogue's order has to win. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Banner } from '../components/banner/Banner';
import AddValue from './AddValue';
import ChangeDialog from './ChangeDialog';
import FromCodeDialog from './FromCodeDialog';
import LinkProject from './LinkProject';
import ProgramScreen from './ProgramScreen';
import UnlinkProject from './UnlinkProject';
import './catalog.css';
// after catalog.css: its parts' stylesheets are then in the catalogue's order already
import Settings from './Settings';
import '../lib/catalog/registry';
import { startCatalog } from '../lib/catalog/catalog';
import type { Ask, CatalogControl, ScreenId } from '../lib/catalog/project-view';
import { setBrandDir } from '../lib/catalog/layout/sample';
import { getSession, subscribe } from '../lib/program/session';
import { onOpenSettings } from '../lib/program/shell';

document.documentElement.dataset.theme = 'default';
document.title = 'UI 시스템';

interface Asked {
  id: number;
  what: Ask;
  done(did: boolean): void;
  refused(why: unknown): void;
}

let asks = 0;

export default function Catalog() {
  const session = useSyncExternalStore(subscribe, getSession);
  const [screen, setScreen] = useState<ScreenId | null>(null);
  /* dialogs may open one from another (값 추가, then its preview): the last one asks */
  const [asked, setAsked] = useState<Asked[]>([]);
  const control = useRef<CatalogControl | null>(null);
  const [aside, setAside] = useState<HTMLElement | null>(null);
  const ask = useRef(
    (what: Ask) =>
      new Promise<boolean>((resolve, reject) => {
        const mine: Asked = {
          id: (asks += 1),
          what,
          done: (did) => {
            setAsked((all) => all.filter((x) => x !== mine));
            resolve(did);
          },
          refused: (why) => {
            setAsked((all) => all.filter((x) => x !== mine));
            reject(why);
          },
        };
        setAsked((all) => [...all, mine]);
      }),
  ).current;
  useEffect(() => {
    /* the office's mark, served from public/images/brand/ */
    setBrandDir(import.meta.env.BASE_URL + 'images/brand/');
    control.current = startCatalog({ ask, show: setScreen }) ?? control.current;
  }, [ask]);
  /* 설정 in the window's tray menu */
  useEffect(() => onOpenSettings(() => control.current?.openScreen('settings')), []);
  /* views on the left, the canvas in the middle, the selected element's properties and the values on the right */
  return (
    <>
      <div className="app" id="app">
        <nav className="rail" id="rail" aria-label="보기"></nav>
        <aside className="side" id="side" aria-label="탐색"></aside>
        <header className="bar" id="bar"></header>
        <main className="canvas" id="canvas">
          {session.ai && !session.ai.on && (
            <Banner
              type="danger"
              ground="tinted"
              hasAction="false"
              detail={
                session.ai.why === 'not_running'
                  ? '프로그램을 다시 열어 주세요. 연결되면 이 화면이 이어집니다.'
                  : `다른 프로그램이 ${session.ai.port} 포트를 쓰고 있어 AI 연결이 꺼져 있습니다. 그 프로그램을 닫고 다시 열어 주세요.`
              }
            >
              프로그램의 서버에 연결할 수 없습니다
            </Banner>
          )}
          <div className="screen" id="screen" hidden>
            {screen === 'settings' ? (
              <Settings ask={ask} />
            ) : (
              session.open && (
                <ProgramScreen
                  key={session.open.project.id}
                  open={session.open}
                  screen={screen}
                  control={control}
                  ask={ask}
                  aside={aside}
                />
              )
            )}
          </div>
          <div className="sheet" id="sheet"></div>
          <div className="dict" id="dict" hidden></div>
        </main>
        <aside className="insp" id="insp" aria-label="속성" data-tour="inspector"></aside>
        <aside className="insp insp--screen" ref={setAside} aria-label="고른 것"></aside>
      </div>
      <div id="dialogs">
        {asked.map(({ id, what, done, refused }, i) => {
          /* the one underneath waits out of sight, with what was typed in it */
          const props = { done, refused, ask, control, open: i === asked.length - 1 };
          switch (what.kind) {
            case 'write':
              return <ChangeDialog key={id} {...props} what={what} />;
            case 'link':
              return <LinkProject key={id} {...props} />;
            case 'unlink':
              return <UnlinkProject key={id} {...props} project={what.project} />;
            case 'from-code':
              return (
                <FromCodeDialog key={id} {...props} values={what.values} written={what.written} />
              );
            case 'add-value':
              return <AddValue key={id} {...props} group={what.group} />;
          }
        })}
      </div>
    </>
  );
}
