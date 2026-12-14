import fs from 'node:fs';
import path from 'node:path';
import type { Project } from '../../../contracts/operations.ts';
import { errorBody, refuse } from '../errors.ts';
import { branchOf } from './git.ts';
import { gitFolder } from './repository.ts';
import { detectLayout, type ProjectLayout } from './layout.ts';

/** A project as the program remembers it. */
export interface LinkedProject {
  id: string;
  name: string;
  root: string;
}

/** The linked projects, kept in the program's own folder on this PC, never in a repository. */
export class ProjectList {
  readonly #file: string;

  constructor(folder: string) {
    this.#file = path.join(folder, 'projects.json');
  }

  all(): LinkedProject[] {
    let text: string;
    try {
      text = fs.readFileSync(this.#file, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
    return (JSON.parse(text) as { projects: LinkedProject[] }).projects;
  }

  #save(projects: LinkedProject[]): void {
    fs.mkdirSync(path.dirname(this.#file), { recursive: true });
    const next = this.#file + '.next';
    fs.writeFileSync(next, JSON.stringify({ version: 1, projects }, null, 2) + '\n');
    fs.renameSync(next, this.#file);
  }

  get(id: string): LinkedProject {
    const project = this.all().find((one) => one.id === id);
    if (!project) throw refuse('project_not_found', `No project with the id "${id}" is linked.`);
    return project;
  }

  /** Links a root. Its id is made from the name and never of another project's. */
  add(name: string, root: string): LinkedProject {
    const projects = this.all();
    const slug =
      name
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '') || 'project';
    let id = slug;
    for (let n = 2; projects.some((one) => one.id === id); n += 1) id = `${slug}-${n}`;
    const project = { id, name, root };
    this.#save([...projects, project]);
    return project;
  }

  remove(id: string): void {
    this.get(id);
    this.#save(this.all().filter((one) => one.id !== id));
  }
}

/** A linked project whose root is there, ready to be read. */
export interface OpenProject extends LinkedProject {
  /** Its layout, read from disk at each call. */
  layout(): ProjectLayout;
}
export async function openProject(list: ProjectList, id: string): Promise<OpenProject> {
  const project = list.get(id);
  if (!fs.statSync(project.root, { throwIfNoEntry: false })?.isDirectory())
    throw refuse('root_missing', `The folder of ${project.name} is gone: ${project.root}.`);
  if (!gitFolder(project.root))
    throw refuse('not_a_repository', `${project.root} is no longer inside a git working folder.`);
  return { ...project, layout: () => detectLayout(project.root) };
}

/** A project as `list_projects` gives it: one that cannot be read is listed all the same. */
export async function describeProject(project: LinkedProject): Promise<Project> {
  const { id, name, root } = project;
  const none = { layout: 'none', design_system: false } as const;
  const there = fs.statSync(root, { throwIfNoEntry: false })?.isDirectory();
  if (!there || !gitFolder(root)) return { id, name, root, ...none, branch: null, missing: true };
  const known = { id, name, root, branch: await branchOf(root), missing: false };
  try {
    const { layout, designSystem } = detectLayout(root);
    return { ...known, layout, design_system: designSystem };
  } catch (error) {
    return { ...known, ...none, problem: errorBody(error) };
  }
}
