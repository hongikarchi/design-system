/* The example screens of a product (src/lib/screens), each at /screens/<name>, in the look `?theme=` names and, with
   `?project=`, in that project's own values. They are seen here as a product shows them; nothing of this page is part of
   them. */
import { Activity, useEffect, useState } from 'react';
import '../tokens/tokens.css';
import { Buildings } from '../lib/screens/Buildings';
import { Figures } from '../lib/screens/Figures';
import { NewTask } from '../lib/screens/NewTask';
import { Overview } from '../lib/screens/Overview';
import { Questions } from '../lib/screens/Questions';
import type { Ground } from '../lib/screens/Shell';
import { TaskPage } from '../lib/screens/TaskPage';
import { Tasks, taskViews, type TaskView } from '../lib/screens/Tasks';
import type { Value } from '../lib/program/api';

const query = new URLSearchParams(location.search);
const theme = query.get('theme') ?? 'default';
document.documentElement.dataset.theme = theme;
document.title = '화면 예시';
/* a look drawn as panels says itself what the parts lie on; the others leave it to the product, and this one asks for grey */
const ground: Ground | undefined = ['neobrutalism', 'bento'].includes(theme)
  ? undefined
  : 'recessed';
const here = () => location.pathname.split('/')[2] || 'overview';
/* what a product's server answers, after its own check of who asks */
const samples: Record<string, string> = {
  '출입문 번호': '0000#',
  '현장 와이파이': 'sample-wifi',
  '도면함 비밀번호': 'sample-drawings',
};

const project = query.get('project');
/** The project's values over the preset's, as its own files put them: a look's over those of every look. */
const wear = (values: Value[]) => {
  const rule = (selector: string, text: (v: Value) => string | null | undefined) => {
    /* set one by one, so that a text that is no value is left out and cannot reach past its own */
    const { style } = document.createElement('i');
    for (const v of values) style.setProperty(v.name, text(v) ?? '');
    return `${selector} { ${style.cssText} }`;
  };
  const worn = document.createElement('style');
  worn.textContent =
    rule(':root', (v) => v.value) +
    rule(`:root[data-theme="${CSS.escape(theme)}"]`, (v) => v.themes[theme]?.value);
  document.head.append(worn);
};

export default function Screens() {
  const [dressed, setDressed] = useState(!project);
  useEffect(() => {
    if (!project) return;
    /* without them the screen stands in the preset's own */
    void import('../lib/program/api')
      .then(({ api }) => api.list_values({ project }))
      .then(wear, () => {})
      .then(() => setDressed(true));
  }, []);
  const [name, setName] = useState(here);
  useEffect(() => {
    const back = () => setName(here());
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, []);
  const go = (to: string) => {
    history.pushState(null, '', `/screens/${to}${location.search}`);
    setName(to);
  };
  const asked = taskViews.find((v) => v.id === query.get('view'))?.id ?? 'list';
  const [view, setView] = useState<TaskView>(asked);
  if (!dressed) return null;
  /* the list stays on the page behind what is opened from it: its view, its day and where it was scrolled to are kept */
  if (name === 'tasks' || name === 'new' || name === 'task')
    return (
      <>
        <Activity mode={name === 'tasks' ? 'visible' : 'hidden'}>
          <Tasks
            ground={ground}
            view={view}
            onView={setView}
            onOpen={() => go('task')}
            onNew={() => go('new')}
          />
        </Activity>
        {name === 'new' && <NewTask ground={ground} onBack={() => go('tasks')} />}
        {name === 'task' && <TaskPage ground={ground} onBack={() => go('tasks')} />}
      </>
    );
  if (name === 'questions') return <Questions ground={ground} />;
  if (name === 'figures') return <Figures ground={ground} />;
  if (name === 'buildings')
    return <Buildings ground={ground} onAsk={async (_, what) => samples[what] ?? null} />;
  return <Overview ground={ground} onOpen={() => go('task')} />;
}
