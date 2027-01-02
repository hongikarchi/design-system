/* panel-spans.ts: how wide each place of a `panel-grid` is whose rows have widths of their own. The registry and the
   React component draw from the same answers. No DOM. */

/** Two panels of a row, by their widths. */
export type PanelWidths = 2 | '2-1' | '1-2' | '7-5' | '5-7';

const FIRST: Record<PanelWidths, number> = { 2: 6, '2-1': 8, '1-2': 4, '7-5': 7, '5-7': 5 };

/** The places the stylesheet knows, two a row, each so many twelfths of it. The list begins anew after its last. */
export const panelSpans = (rows: PanelWidths[]): Record<string, number> =>
  Object.fromEntries(
    Array.from({ length: rows.length && 12 }, (_, i) => {
      const first = FIRST[rows[(i >> 1) % rows.length]!];
      return [`--_${i + 1}`, i % 2 ? 12 - first : first];
    }),
  );
