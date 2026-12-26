import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { linked, read, tempFolder, write } from './fixture.ts';

test('a project is connected at the top of its repository, and what its files held stays', async () => {
  const home = tempFolder();
  process.env.DESIGN_SYSTEM_HOME = home;
  write(home, { '.claude/skills/design-system/SKILL.md': 'skill', '.codex/config.toml': '' });
  const { root, call, commit } = linked({
    '.mcp.json': '{\r\n  "mcpServers": {\r\n    "rhino": { "type": "stdio" }\r\n  }\r\n}\r\n',
    'web/src/tokens/tokens.css': ':root {\n}\n',
  });
  expect(await call('get_ai_connection', {})).toMatchObject({
    claude: { installed: true, skill: true },
    codex: { installed: true, skill: false },
    projects: [{ claude: false, codex: false }],
  });
  const { files } = await commit('connect_ai', {});
  expect(files.map((file) => file.path).sort()).toEqual(['.codex/config.toml', '.mcp.json']);
  const json = read(root, '.mcp.json');
  expect(json).toContain('\r\n');
  expect(JSON.parse(json).mcpServers).toEqual({
    rhino: { type: 'stdio' },
    'design-system': { type: 'http', url: 'http://127.0.0.1:47180/mcp' },
  });
  expect(read(root, '.codex/config.toml')).toBe(
    '[mcp_servers.design-system]\nurl = "http://127.0.0.1:47180/mcp"\n',
  );
  expect((await call('get_ai_connection', {})).projects).toMatchObject([
    { claude: true, codex: true },
  ]);
  expect((await commit('connect_ai', {})).files).toEqual([]);
  delete process.env.DESIGN_SYSTEM_HOME;
});

test.each([
  ['broken', '{\n  "mcpServers": {\n    "rhino": }\n}\n', '.mcp.json:3 is not valid JSON.'],
  ['null', 'null\n', '.mcp.json:1 is not a JSON object.'],
  ['a list', '[]\n', '.mcp.json:1 is not a JSON object.'],
])(
  'a .mcp.json that cannot be understood is named and nothing is written: %s',
  async (_, text, message) => {
    const { root, preview } = linked({ '.mcp.json': text });
    await expect(preview('connect_ai', {})).rejects.toMatchObject({
      code: 'unreadable_file',
      message,
      list: [message.split(' ')[0]],
    });
    expect(read(root, '.mcp.json')).toBe(text);
    expect(fs.existsSync(path.join(root, '.codex'))).toBe(false);
  },
);

test('a .mcp.json with a byte order mark is read, and keeps it', async () => {
  const { root, call, commit } = linked({
    '.mcp.json': '\uFEFF{\r\n  "mcpServers": { "rhino": { "type": "stdio" } }\r\n}\r\n',
  });
  await commit('connect_ai', {});
  const json = read(root, '.mcp.json');
  expect(json.startsWith('\uFEFF{\r\n')).toBe(true);
  expect(Object.keys(JSON.parse(json.slice(1)).mcpServers)).toEqual(['rhino', 'design-system']);
  expect((await call('get_ai_connection', {})).projects).toMatchObject([
    { claude: true, codex: true },
  ]);
  expect((await commit('connect_ai', {})).files).toEqual([]);
});

test('a project whose root lies below the top of its repository is connected at the top', async () => {
  const { root, program, call } = linked({ 'web/src/tokens/tokens.css': ':root {\n}\n' });
  const web = program.projects.add('Web', path.join(root, 'web'));
  const shown = (await call('connect_ai', { project: web.id, dry_run: true })) as unknown as {
    preview: string;
  };
  await call('connect_ai', { project: web.id, preview: shown.preview });
  expect(fs.existsSync(path.join(root, '.mcp.json'))).toBe(true);
  expect(fs.existsSync(path.join(root, 'web', '.mcp.json'))).toBe(false);
});
