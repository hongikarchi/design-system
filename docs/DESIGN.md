# design-system design

How the project looks. This repository is the design system itself: its look is taken from the office's own finished work, never invented (`AGENTS.md`).

Design system: this repository. How the three systems share one value frame, and what each keeps on purpose, is in `docs/ui.md`, "Systems"; each system's own rules are in `docs/ui.md`, `docs/layout.md` and `docs/drawing.md`.

| What | Where |
|---|---|
| Values: raw values and roles per system | `src/tokens/ui/`, `src/tokens/layout/`, `src/tokens/drawing/`; `src/tokens/tokens.css` imports them all, `src/tokens/tokens.ts` lists the roles with their Korean names |
| The UI, drawing and layout systems | `src/lib/ui/`, `src/lib/drawing/`, `src/lib/layout/` |
| Page templates | `src/lib/templates/` |
| Fonts | `public/fonts/` |
| The project's logo, also the favicon: a near-black tile with four white squares, the last one smaller (the parts of a system). Drawn by hand on a 24-unit grid and checked at 16 px | `public/logo.svg` |
| The browser build for pages opened from disk | `public/lib/design-system.js` (`docs/layout.md`, "Files") |
| Figma variables and components, generated | `public/figma/` |
| The catalogue and the template viewer | `src/pages/` over `src/lib/catalog/` and `src/pages/template-viewer.ts` |
