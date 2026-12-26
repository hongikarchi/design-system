/* cad-view.ts: what a drawing part is in the office's DWG, as markup for the inspector. */
import { UI, type Item, type Props } from '../ui/ui';

const { esc } = UI;

/* the part's CAD records (src/lib/drawing/cad-records.ts) for the form shown: what it is in the office's DWG */
const CAD_OBJECT: Record<string, string> = {
  block: '블록',
  dimension: '치수 객체',
  leader: '지시선 객체 (LEADER)',
  hatch: '해치',
};
const CAD_MATERIAL: Record<string, string> = {
  earth: '흙',
  concrete: '콘크리트',
  steel: '철',
  insulation: '단열재',
};
const CAD_MISSING: Record<string, string> = {
  block: '블록 이름',
  source: '사무소 블록인지',
  layer: '레이어',
  attributes: '속성',
  'attributes.tag': '속성 이름',
  insert: '놓는 방법',
};
export const cadHTML = (it: Item, p: Props) =>
  ((it.cad || []) as any[])
    .flatMap((r) => (r.sameAs ? UI.items.get(r.sameAs)?.cad || [] : [r]))
    .filter((r) => Object.entries(r.when || {}).every(([k, v]) => p[k] === v))
    .map((r) => {
      const rows: [string, string][] = [['종류', CAD_OBJECT[r.object] || r.object]];
      if (r.block)
        rows.push([
          '블록',
          `${r.block} (${r.source === 'office' ? '사무소 블록' : '우리가 만든 블록'})`,
        ]);
      if (r.layer) rows.push(['레이어', r.layer]);
      if (r.layers)
        rows.push([
          '재료별 레이어',
          Object.entries(r.layers)
            .map(([k, v]) => `${k} ${v}`)
            .join(', '),
        ]);
      for (const a of r.attributes || [])
        rows.push([
          '속성 ' + (a.tag || '(이름 모름)'),
          a.from.startsWith('value:') ? a.from.slice(6) : (it.parts || {})[a.from] || a.from,
        ]);
      if (r.text) rows.push(['글자', `${r.text.style}, ${r.text.layer}, 높이 ${r.text.height}`]);
      for (const [k, l] of Object.entries<any>(r.lines || {}))
        rows.push([
          (it.parts || {})[k] || k,
          l.layer + (l.linetype ? `, ${l.linetype.replace('{s}', '<축척>')}` : ''),
        ]);
      for (const [k, bands] of Object.entries<any>(r.patterns || {}))
        rows.push([
          `${CAD_MATERIAL[k] || k} 무늬`,
          bands
            .map(
              (b: any) =>
                `${b.min ? (b.max ? `1/${b.min}~1/${b.max}` : `1/${b.min} 이하`) : `1/${b.max} 이상`} ${[...b.hatch.map((h: any) => h.pattern), ...(b.line ? [b.line] : [])].join(' + ') || '테두리만'}`,
            )
            .join(', '),
        ]);
      if (r.dimstyle) rows.push(['치수 스타일', r.dimstyle.replace('{s}', '<축척>')]);
      if (r.leader) rows.push(['화살표, 점', `${r.leader.arrow}, ${r.leader.dot}`]);
      if (r.insert) rows.push(['삽입 축척', String(r.insert.scale)]);
      if ((r.none || []).length)
        rows.push([
          '사무소 파일에 없는 것',
          r.none.map((m: string) => CAD_MISSING[m] || m).join(', '),
        ]);
      if ((r.missing || []).length)
        rows.push(['받지 못한 값', r.missing.map((m: string) => CAD_MISSING[m] || m).join(', ')]);
      return `<dl class="spec" data-cad>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd class="ui-mono">${esc(v)}</dd>`).join('')}</dl>`;
    })
    .join('');
