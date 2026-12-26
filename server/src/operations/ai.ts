import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MCP_PATH, PORT } from '../../../contracts/operations.ts';
import { readJson, readText } from '../project/files.ts';
import { topFolder } from '../project/git.ts';
import { openProject } from '../project/project-list.ts';
import type { Change } from '../write/writes.ts';
import * as z from 'zod';
import { defineOperation, project, type Operation } from './registry.ts';

/* The AI tools on this PC and the program (docs/SPEC.md, "설정"). Registering a tool is AccountSwitch's; what a project
   names in its own files is the project's, written here through the preview as the mcp-in-project skill writes it. */

const NAME = 'design-system';
/** The address every project names: the program's one fixed port (ADR-004). The files are committed and shared. */
const URL = `http://127.0.0.1:${PORT}${MCP_PATH}`;
const CLAUDE = '.mcp.json';
const CODEX = '.codex/config.toml';
const TABLE = /^\s*\[\s*mcp_servers\s*\.\s*(?:design-system|"design-system")\s*\]/m;

/** Where the AI tools keep their own folders: the user's home, or DESIGN_SYSTEM_HOME for a trial. */
const home = (): string => process.env.DESIGN_SYSTEM_HOME || os.homedir();
const there = (...at: string[]): boolean => fs.existsSync(path.join(home(), ...at));

type ClaudeFile = { mcpServers?: Record<string, unknown> } | null;
const claudeNames = (top: string): unknown => {
  try {
    return (readJson(top, CLAUDE) as ClaudeFile)?.mcpServers?.[NAME];
  } catch {
    return undefined;
  }
};
const codexNames = (top: string): boolean => TABLE.test(readText(top, CODEX) ?? '');

export const getAiConnection = defineOperation({
  name: 'get_ai_connection',
  description:
    "Says whether Claude Code and Codex are on this PC with the program's skill, and for each linked project whether its own .mcp.json and .codex/config.toml name the program. Reads only; registering a tool is AccountSwitch's.",
  input: {},
  run: async ({ program }) => ({
    claude: { installed: there('.claude'), skill: there('.claude', 'skills', NAME, 'SKILL.md') },
    codex: { installed: there('.codex'), skill: there('.agents', 'skills', NAME, 'SKILL.md') },
    projects: await Promise.all(
      program.projects.all().map(async ({ id, name, root }) => {
        const top = fs.existsSync(root)
          ? ((await topFolder(root).catch(() => null)) ?? root)
          : root;
        return { id, name, claude: !!claudeNames(top), codex: codexNames(top) };
      }),
    ),
  }),
});

/** The two files with the program named in them; what they hold besides stays as it is, also an entry of another form,
    the ends of the lines and a byte order mark. */
export function connectionChanges(top: string): Change[] {
  const changes: Change[] = [];
  const json = readText(top, CLAUDE);
  if (!claudeNames(top)) {
    const eol = json?.includes('\r\n') ? '\r\n' : '\n';
    const mark = json?.startsWith('\uFEFF') ? '\uFEFF' : '';
    const file = json ? (readJson(top, CLAUDE) as ClaudeFile) : null;
    const mcpServers = { ...file?.mcpServers, [NAME]: { type: 'http', url: URL } };
    changes.push({
      path: CLAUDE,
      after: mark + JSON.stringify({ ...file, mcpServers }, null, 2).replaceAll('\n', eol) + eol,
      read: json,
    });
  }
  const toml = readText(top, CODEX);
  if (!codexNames(top)) {
    const eol = toml?.includes('\r\n') ? '\r\n' : '\n';
    const before = toml ? toml.replace(/\s*$/, '') + eol + eol : '';
    changes.push({
      path: CODEX,
      after: `${before}[mcp_servers.${NAME}]${eol}url = "${URL}"${eol}`,
      read: toml,
    });
  }
  return changes;
}

/** Not defineWrite: the files lie at the top of the repository, which may hold the project's root below it. */
export const connectAi: Operation = {
  name: 'connect_ai',
  description:
    "Names the program in a project's .mcp.json (Claude Code) and .codex/config.toml (Codex), at the top of its repository, so that conversations opened there can use it; what the files hold besides stays. A new conversation is needed afterwards. Call list_projects first for the id of `project`. Takes two calls: connect_ai with `dry_run: true` gives the change and a `preview` id and writes nothing; show the change, then call it again with the same input and that `preview` to write exactly that diff.",
  input: z.strictObject({
    project,
    dry_run: z.boolean().optional().describe('True: only show what would change.'),
    preview: z.string().optional().describe('The id the dry run gave: write that diff.'),
  }),
  readOnly: false,
  writes: true,
  async run(call, given) {
    const open = await openProject(call.program.projects, given.project as string);
    const top = (await topFolder(open.root)) ?? open.root;
    return call.program.writes.run({
      operation: 'connect_ai',
      project: { id: open.id, root: top },
      input: given,
      subject: CLAUDE,
      source: call.source,
      plan: () => ({ changes: connectionChanges(top), places: [CLAUDE, '.codex'] }),
    });
  },
};
