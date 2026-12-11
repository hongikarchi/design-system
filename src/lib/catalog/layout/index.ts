/* index.ts: every layout catalogue topic, registered with UI.topic in the order the catalogue lists them.
   sample.ts comes first: it sets the sample furniture and UI.lay, which the topics use. The layout system, its
   helpers (schedule, lane graph) and the page templates must be loaded before this module: templates.ts lists the
   templates registered at the time it is evaluated. */
import { UI, type Topic } from '../../ui/ui';
import './sample';
import { pageFrame } from './page-frame';
import { typeRoles } from './type-roles';
import { furnitureTopic } from './furniture';
import { pageParts } from './page-parts';
import { a3Parts } from './a3-parts';
import { deckParts } from './deck-parts';
import { templatesTopic } from './templates';

export const layoutTopics: Topic[] = [
  pageFrame,
  typeRoles,
  furnitureTopic,
  pageParts,
  a3Parts,
  deckParts,
  templatesTopic,
];

layoutTopics.forEach((t) => UI.topic(t));
