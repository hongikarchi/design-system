/* The example screens of a product (src/lib/screens), each at /screens/<name>, in the look `?theme=` names. They are
   seen here as a product shows them; nothing of this page is part of them. */
import { useState } from 'react';
import '../tokens/tokens.css';
import { Buildings } from '../lib/screens/Buildings';
import { NewTask } from '../lib/screens/NewTask';
import { Overview } from '../lib/screens/Overview';
import { Questions } from '../lib/screens/Questions';
import type { Ground } from '../lib/screens/Shell';
import { TaskPage } from '../lib/screens/TaskPage';
import { Tasks, taskViews, type TaskView } from '../lib/screens/Tasks';

const query = new URLSearchParams(location.search);
const theme = query.get('theme') ?? 'default';
document.documentElement.dataset.theme = theme;
document.title = '화면 예시';
const ground: Ground = theme === 'neobrutalism' ? 'panels' : 'recessed';
const go = (name: string) => location.assign(`/screens/${name}${location.search}`);
/* what a product's server answers, after its own check of who asks */
const samples: Record<string, string> = {
  '출입문 번호': '0000#',
  '현장 와이파이': 'sample-wifi',
  '도면함 비밀번호': 'sample-drawings',
};

export default function Screens() {
  const name = location.pathname.split('/')[2] || 'overview';
  const asked = taskViews.find((v) => v.id === query.get('view'))?.id ?? 'list';
  const [view, setView] = useState<TaskView>(asked);
  if (name === 'tasks')
    return (
      <Tasks
        ground={ground}
        view={view}
        onView={setView}
        onOpen={() => go('task')}
        onNew={() => go('new')}
      />
    );
  if (name === 'new') return <NewTask ground={ground} onBack={() => go('tasks')} />;
  if (name === 'task') return <TaskPage ground={ground} onBack={() => go('tasks')} />;
  if (name === 'questions') return <Questions ground={ground} />;
  if (name === 'buildings')
    return <Buildings ground={ground} onAsk={async (_, what) => samples[what] ?? null} />;
  return <Overview ground={ground} onOpen={() => go('task')} />;
}
