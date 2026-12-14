/* index.ts: every drawing topic, registered with UI.topic in the order the catalogue lists them, after the UI topics.
   A topic is one <id>.ts (marks drawn on the shared sample sheet of ../draw.ts) and one <id>.css. */
import { UI, type Topic } from '../../ui/ui';
import { orient } from './orient';
import { marks } from './marks';
import { labels } from './labels';
import { frames } from './frames';
import { cad } from './cad';
import { buildings } from './building';

export const topics: Topic[] = [orient, marks, labels, frames, cad, buildings];

topics.forEach((t) => UI.topic(t));
