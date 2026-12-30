/* One example screen of src/lib/screens in one look, for the drawings of issue #750. Beside src/pages/Screens.tsx it
   takes the ground apart from the look (`ground=`), as a project's code does, and the throwaway looks of trials/. */
import { createRoot } from 'react-dom/client';
import '../../src/tokens/tokens.css';
import { Buildings } from '../../src/lib/screens/Buildings';
import { Overview } from '../../src/lib/screens/Overview';
import { Questions } from '../../src/lib/screens/Questions';
import type { Ground } from '../../src/lib/screens/Shell';
import { TaskPage } from '../../src/lib/screens/TaskPage';
import { Tasks } from '../../src/lib/screens/Tasks';
import './trials/bento.css';
import './trials/glass.css';
import './trials/neumorphism.css';

const q = new URLSearchParams(location.search);
document.documentElement.dataset.theme = q.get('look') ?? 'default';
const ground = (q.get('ground') ?? 'recessed') as Ground;
const screens = {
  overview: <Overview ground={ground} />,
  tasks: <Tasks ground={ground} view="board" />,
  task: <TaskPage ground={ground} onBack={() => {}} />,
  questions: <Questions ground={ground} />,
  buildings: <Buildings ground={ground} onAsk={async () => null} />,
};
createRoot(document.getElementById('root')!).render(
  screens[(q.get('screen') ?? 'overview') as keyof typeof screens],
);
