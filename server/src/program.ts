import { EventEmitter } from 'node:events';
import type { ProgramEvent } from '../../contracts/operations.ts';
import { BUILT_IN, type PresetFolder } from './preset/presets.ts';
import { ProjectList } from './project/project-list.ts';
import { Watcher } from './watch.ts';
import { Work } from './work.ts';
import { Writes } from './write/writes.ts';

/** What the operations work on: the linked projects, the writes, and whoever listens to what happens. */
export interface Program {
  projects: ProjectList;
  presets: PresetFolder[];
  writes: Writes;
  work: Work;
  /** Tells every listener. */
  tell(event: ProgramEvent): void;
  /** Listens; returns what stops it. While somebody listens the linked projects are watched. */
  listen(listener: (event: ProgramEvent) => void): () => void;
}

/** `folder` is where the program keeps its own settings; `now` is the clock, replaced in tests. */
export function createProgram(
  folder: string,
  now: () => number = Date.now,
  presets: PresetFolder[] = BUILT_IN,
): Program {
  const events = new EventEmitter().setMaxListeners(0);
  const tell = (event: ProgramEvent): void => void events.emit('event', event);
  const projects = new ProjectList(folder);
  const watcher = new Watcher(projects, tell);
  events.on('event', (event: ProgramEvent) => {
    if (event.kind === 'written') watcher.wrote(event.project, event.source);
    if (event.kind === 'changed') watcher.linked(event.project);
  });
  return {
    projects,
    presets,
    writes: new Writes(now, tell),
    work: new Work(now),
    tell,
    listen(listener) {
      events.on('event', listener);
      const stopWatching = watcher.start();
      return () => {
        events.off('event', listener);
        stopWatching();
      };
    },
  };
}
