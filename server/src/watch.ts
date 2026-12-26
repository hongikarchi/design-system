import fs from 'node:fs';
import path from 'node:path';
import type { ProgramEvent, Source } from '../../contracts/operations.ts';
import { filesUnder, kindOf } from './project/files.ts';
import { headFile } from './project/git.ts';
import { detectLayout, MAP_FILE, RECORD_FILE, WEB_PLACES } from './project/layout.ts';
import { partFiles } from './project/parts.ts';
import type { LinkedProject, ProjectList } from './project/project-list.ts';
import { readValueFiles, readValues, toValue } from './project/values.ts';

/* Tells when a linked project changed on disk (docs/SPEC.md, "Watching projects"). It looks once a second instead of
   asking the system to tell: an open watch keeps a person on Windows from renaming or deleting the folder, and network
   drives do not always tell. */

const EVERY = 1000;

/** What is known of a project since the last look. */
interface Look {
  /** The folders and files that are watched. */
  paths: string[];
  head: string | null;
  /** Every watched file with its time and size, and the branch; null while the root is missing. */
  signature: string | null;
  /** Each value and part by name, with what tells one state from another. */
  things: Map<string, string>;
}

const stampOf = (root: string, file: string): string => {
  const stat = fs.statSync(path.join(root, file), { throwIfNoEntry: false });
  return stat ? `${stat.mtimeMs}:${stat.size}` : '';
};

function signatureOf(root: string, paths: string[], head: string | null): string | null {
  if (!head || !fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) return null;
  let branch: string;
  try {
    branch = fs.readFileSync(head, 'utf8');
  } catch {
    return null;
  }
  const files = paths.flatMap((at) =>
    kindOf(root, at) === 'folder' ? filesUnder(root, at) : [at],
  );
  return [branch, ...files.map((file) => `${file} ${stampOf(root, file)}`)].join('\n');
}

function look(root: string, before?: Look): Look {
  const there = fs.statSync(root, { throwIfNoEntry: false })?.isDirectory();
  const head = there ? headFile(root) : null;
  let paths = [MAP_FILE, RECORD_FILE, WEB_PLACES.tokens, WEB_PLACES.components, WEB_PLACES.lib];
  let things = before?.things ?? new Map<string, string>();
  // taken first: a change made while the files are read is then seen at the next look
  const early = signatureOf(root, before?.paths ?? paths, head);
  if (early !== null)
    try {
      const layout = detectLayout(root);
      const { components = {}, lib = {}, tokens = {} } = layout.map ?? {};
      if (layout.map)
        paths = [MAP_FILE, RECORD_FILE, WEB_PLACES.tokens].concat(
          Object.keys(tokens),
          Object.keys(components),
          Object.keys(lib),
        );
      paths = [...new Set([...paths, ...layout.valueFiles])];
      things = new Map([
        ...readValues(readValueFiles(layout)).map((value): [string, string] => {
          const { file: _file, line: _line, ...rest } = toValue(value);
          const themes = Object.entries(rest.themes).map(([theme, d]) => [theme, d.value]);
          return [value.name, JSON.stringify([rest.value, rest.resolved, themes])];
        }),
        ...partFiles(layout).map((part): [string, string] => [
          part.id,
          part.files.map((file) => `${file} ${stampOf(root, file)}`).join('\n'),
        ]),
      ]);
    } catch {
      /* a file that cannot be read now: what was known of the values stays until it can */
    }
  const same = before && before.paths.join('\n') === paths.join('\n');
  return { paths, head, signature: same ? early : signatureOf(root, paths, head), things };
}

const changedNames = (a: Map<string, string>, b: Map<string, string>): string[] =>
  [...new Set([...a.keys(), ...b.keys()])].filter((name) => a.get(name) !== b.get(name));

/** Watches the linked projects while somebody listens. */
export class Watcher {
  readonly #projects: ProjectList;
  readonly #tell: (event: ProgramEvent) => void;
  readonly #looks = new Map<string, Look>();
  /** The projects the program itself just wrote into, and for whom. */
  readonly #written = new Map<string, Source>();
  #listeners = 0;
  #timer: NodeJS.Timeout | null = null;
  #looking = false;

  constructor(projects: ProjectList, tell: (event: ProgramEvent) => void) {
    this.#projects = projects;
    this.#tell = tell;
  }

  /** One more listener; gives what takes it away again. */
  start(): () => void {
    this.#listeners += 1;
    if (this.#listeners === 1) this.#next(0);
    let on = true;
    return () => {
      if (!on) return;
      on = false;
      this.#listeners -= 1;
      if (this.#listeners) return;
      if (this.#timer) clearTimeout(this.#timer);
      this.#timer = null;
      this.#looks.clear(); // the next listener reads everything anew
    };
  }

  /** The program wrote into a project: the next look's change is that source's, and comes at once. */
  wrote(project: string, source: Source): void {
    if (!this.#listeners) return;
    this.#written.set(project, source);
    this.#next(0);
  }

  /** A project was just linked: its state now is what its first change is compared with. The next look can be a second
      away, and would take a change made until then for the state it always had. One just unlinked is forgotten:
      another folder can be linked under its id before the next look. */
  linked(id: string): void {
    const project = this.#projects.all().find((one) => one.id === id);
    if (!project) this.#looks.delete(id);
    if (!project || !this.#listeners || this.#looks.has(id)) return;
    try {
      this.#looks.set(id, look(project.root));
    } catch (error) {
      console.error(error); // the project is linked all the same; the next look reads it
    }
  }

  #next(after: number): void {
    if (this.#looking) return; // the look that runs now asks for the next one
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.#look(), after);
    this.#timer.unref();
  }

  async #look(): Promise<void> {
    this.#looking = true;
    try {
      const projects = this.#projects.all();
      for (const id of this.#looks.keys())
        if (!projects.some((project) => project.id === id)) this.#looks.delete(id);
      for (const project of projects) await this.#lookAt(project);
    } catch (error) {
      console.error(error); // the watch goes on
    } finally {
      this.#looking = false;
      if (this.#listeners) this.#next(this.#written.size ? 0 : EVERY);
    }
  }

  async #lookAt({ id, root }: LinkedProject): Promise<void> {
    const source = this.#written.get(id);
    this.#written.delete(id);
    const before = this.#looks.get(id);
    if (before) {
      if (before.signature !== null) {
        if (signatureOf(root, before.paths, before.head) === before.signature) return;
      } else if (!fs.existsSync(root)) return;
    }
    const now = look(root, before);
    if (!this.#listeners) return;
    this.#looks.set(id, now);
    if (!before || before.signature === now.signature) return;
    const names = changedNames(before.things, now.things);
    this.#tell({ kind: 'changed', project: id, source: source ?? 'outside', names });
  }
}
