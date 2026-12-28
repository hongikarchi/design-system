# Fonts

The one set of fonts of every system and page in this repository, kept beside the styles so a page opens from disk without a network. A page links `fonts.css` here first (`docs/ui.md`, "Systems").

| Folder | Family | Source | Licence |
|---|---|---|---|
| `noto-sans-kr/` | Noto Sans KR Variable (split by Unicode range) | fontsource `@fontsource-variable/noto-sans-kr` | SIL Open Font License 1.1 (`LICENSE` in the folder) |
| `inter/` | Inter Variable (Latin, Latin Extended) | fontsource `@fontsource-variable/inter` | SIL Open Font License 1.1 (`LICENSE` in the folder) |
| `jetbrains-mono/` | JetBrains Mono Variable (Latin, Latin Extended) | fontsource `@fontsource-variable/jetbrains-mono` | SIL Open Font License 1.1 (`LICENSE` in the folder) |
| `pretendard/` | Pretendard Variable 1.3.9 (split by Unicode range), used by the theme `neobrutalism` only | npm `pretendard` | SIL Open Font License 1.1 (`LICENSE` in the folder) |

Noto Sans KR for Hangul, Inter for Latin and figures, JetBrains Mono for aligned numbers and codes. The font stacks that name them are the shared raw values `--raw-font-sans` and `--raw-font-mono` (`src/tokens/ui/tokens.raw.css`).

`fonts.css` imports one stylesheet per family, `<family>/<family>.css`, which holds the `@font-face` rules of its package with the paths made relative; do not edit those by hand. Which line a project may take out: `docs/ui.md`, "The look `neobrutalism`".
