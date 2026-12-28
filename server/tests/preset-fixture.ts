import { BUILT_IN } from '../src/preset/presets.ts';
import { git, linked, makeProject, PLACEHOLDER, type Files } from './fixture.ts';

/** A small preset with what the office's has: systems taken whole, a theme, fonts, a picture, a helper for tests. */
export const PRESET: Files = {
  'design-system.map.json': JSON.stringify({
    tokens: { 'src/tokens/ui': 'ui', 'src/tokens/tokens.css': 'tokens.css' },
    components: {
      'src/components/button': 'button',
      'src/components/tag': 'tag',
      'src/components/mark': 'mark',
    },
    lib: { 'src/lib/ui': 'ui', 'src/lib/catalog/markup.ts': 'catalog/markup.ts' },
    fonts: { 'public/fonts': '.' },
    images: { 'public/images/brand': 'brand' },
  }),
  'src/tokens/tokens.css': `@import './ui/values.css';\n@import './ui/dark.css';\n`,
  'src/tokens/ui/values.css': `:root {
  --raw-ink: #121212;
  --raw-paper: #fafaf8;
  --raw-face: 'Inter Variable', sans-serif;
  --color-ink: var(--raw-ink);
  --color-line: var(
    --raw-ink
  ); /* the same */
  --type-body-font-family: var(--raw-face);
  /* prettier-ignore */
  --line-thin: 0.30;
  --color-unused: #ff0000;
}
`,
  'src/tokens/ui/dark.css': `:root[data-theme='dark'],\n:root[data-mode='dark'] {\n  --color-ink: var(--raw-paper);\n}\n`,
  'src/components/button/Button.tsx': `import '../../lib/ui/ui.css';\nimport { cx } from '../../lib/ui/cx';\nexport const Button = () => <button className={cx('ui-button')} />;\n`,
  'src/components/button/Button.test.tsx': `import { match } from '../../lib/catalog/markup';\nmatch();\n`,
  'src/components/tag/Tag.tsx': `import { Button } from '../button/Button';\nconst tone = 'thin';\nexport const Tag = () => <i style={{ borderWidth: \`var(--line-\${tone})\` }}><Button /></i>;\n`,
  'src/components/mark/Mark.tsx': `export const Mark = () => <img src="/images/brand/mark.png" />;\n`,
  'src/lib/ui/ui.css': `/* not var(--color-unused) */\n.ui-button { color: var(--color-ink); border-color: var(--color-line); font-family: var(--type-body-font-family); }\n`,
  'src/lib/ui/cx.ts': `export const cx = (name: string): string => name;\n`,
  'src/lib/catalog/markup.ts': `export const match = (): void => {};\n`,
  'src/lib/catalog/catalog.json': JSON.stringify({
    topics: [
      {
        system: 'ui',
        items: [
          { id: 'button', kind: 'component', html: { class: 'ui-button' } },
          { id: 'stepper', kind: 'component', html: { class: 'ui-stepper' } },
        ],
      },
    ],
  }),
  'src/pages/Own.tsx': `the preset's own page\n`,
  'public/fonts/fonts.css': `@import './inter/inter.css';\n`,
  'public/fonts/inter/inter.css': `@font-face { font-family: 'Inter Variable'; src: url(inter.woff2); }\n`,
  'public/fonts/inter/inter.woff2': Buffer.from([0, 1, 2, 255]),
  'public/images/brand/mark.png': Buffer.from([137, 0, 80]),
};
/** The button the web template starts a project with. */
export const SCAFFOLD_CSS = `.button {
  padding: var(--space-8) var(--space-16);
  border: 1px solid var(--color-line);
  background: var(--color-background);
  color: var(--color-text);
  font: inherit;
}
`;
export const FRESH: Files = {
  'src/tokens/tokens.css': PLACEHOLDER,
  'src/tokens/tokens.ts': `// Design system: not set (docs/DESIGN.md).\nexport const tokens = { color: { text: '#111111' } } as const;\n`,
  'src/tokens/tokens.test.ts': `the template's test\n`,
  'src/components/button/Button.css': SCAFFOLD_CSS,
  'src/lib/.gitkeep': '',
  'public/fonts/.gitkeep': '',
  'docs/DESIGN.md': `# Design\n\nDesign system: not set\n`,
  'index.html': `<div id="root"></div>\n`,
  'tsconfig.json': '{}\n',
};

/** A linked project beside the small preset, which stands where the office's does. */
export function setUp(files: Files = FRESH, preset: Files = PRESET) {
  const project = linked(files);
  const root = makeProject(preset);
  project.program.presets = [{ ...BUILT_IN[0]!, root }];
  return { ...project, presetRoot: root, version: git(root, 'rev-parse', 'HEAD').trim() };
}
