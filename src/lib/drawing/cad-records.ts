/* cad-records.ts: what each drawing part is in the office's CAD files (issue #320), so that a converter (the shared
   skill drawing-to-cad) writes an office-standard DWG without guessing. Pure data, no imports: scripts/export-catalog.ts
   writes it as src/lib/catalog/cad.json, the one file the converter reads, and the topics hang each part's records on
   its item as `cad` (the catalogue's right panel shows them).

   Every length is model mm at 1/100, as the office's files and the writer the user accepted have them: at 1/n it is
   multiplied by n / 100. Where the values come from: the office's 일반사항 DWG and plot style, and the writer of the
   first project that delivered on them (2026-12-15). A value that was not handed over stands in `missing`; the converter
   stops there and never guesses. Field names agreed with the AccountSwitch side; docs/drawing.md, "CAD records". */

/** One attribute of a block, in the order of the block's attribute definitions. */
export interface CadAttribute {
  /** the attribute's tag; left out only when it is named in the record's `missing` */
  tag?: string;
  /** what fills it: a part name of the catalogue item (`parts`), or `value:<what>` for a word the item does not draw */
  from: string;
  /** the written form, {value} standing for what fills it */
  format?: string;
  /** `given`: stands at the drawing's own place for it where the drawing gives one, else at the definition's */
  place?: 'given';
  /** ours: where the definition puts it (its alignment point), its height, layer and justification */
  at?: [number, number];
  height?: number;
  layer?: string;
  justify?: 'left' | 'center' | 'right';
}

/** One piece of a block of ours, in block units (model mm at 1/100). Every piece lies on the record's line layer. */
export type CadShape =
  | { circle: [number, number, number] }
  | { line: [[number, number], [number, number]] }
  /** `color`: an ACI colour of its own, only where the writer the user accepted gives one */
  | { polyline: [number, number][]; closed?: boolean; color?: number }
  /** a solid hatch, colour by layer; `minus`: a circle cut out of it (the section mark's corner) */
  | { solid: [number, number][]; minus?: [number, number, number] }
  /** a fixed word, not an attribute */
  | { text: string; at: [number, number]; height: number; layer: string; justify: 'center' };

export interface CadRecord {
  /** which form of the item this record is for, by its props; the record holds for no other form */
  when?: Record<string, string>;
  object: 'block' | 'dimension' | 'leader' | 'hatch';
  /** block: its name, and whether it is the office's (in the 일반사항 DWG) or ours (an attributed block made in a project
      and taken as the office standard, user 2026-12-15) */
  block?: string;
  source?: 'office' | 'ours';
  /** the layer the object lies on; `lineLayer`: the layer of a block of ours' own lines */
  layer?: string;
  /** hatch: the layer by the item's material, where it has one */
  layers?: Record<string, string>;
  lineLayer?: string;
  attributes?: CadAttribute[];
  /** words that go with the object: text style, layer, height */
  text?: { style: string; layer: string; height: number; justify?: 'right' | 'away-from-leader' };
  /** how it is placed: the insert scale at 1/100 (x n/100 at 1/n), where its base point goes and how it is turned, by
      the names of `cadStandard.insert`; `upright`: its words stand upright however it is turned; `stretch`: how it
      widens to its words */
  insert?: {
    scale: number;
    base?: keyof typeof cadStandard.insert.base;
    rotation?: keyof typeof cadStandard.insert.rotation;
    upright?: keyof typeof cadStandard.insert.upright;
    stretch?: 'box-to-name';
  };
  /** ours: the block's definition, so it can be made where the template lacks it */
  definition?: CadShape[];
  /** dimension and leader: the dimension style; {s} is the nearest of `standard.dimScales` to the drawing's scale */
  dimstyle?: string;
  /** leader: the arrow's size and the dot's (dimasz), and the block that makes the head a dot (dimldrblk) */
  leader?: { arrow: number; dot: number; dotBlock: string };
  /** hatch: a solid fill's colour by its grey on the screen (ACI), and fills that are left out */
  fills?: Record<string, number>;
  /** words written over a block without attributes, right-justified at these points of the block (1/100) */
  words?: Record<string, { at: [number, number]; format?: string }>;
  /** the same object as that part's: one insert a sheet serves both, the record stands there */
  sameAs?: string;
  /** what the hand-off did not give: the converter stops on it */
  missing?: string[];
}

export const cadStandard = {
  /** the office's 일반사항 DWG: every file starts from its layers, linetypes, text and dimension styles and blocks */
  template: '일반사항 DWG',
  ctb: 'LFTH-A3(new).ctb',
  codepage: 'ANSI_949',
  version: 'AC1027',
  units: 'mm',
  space: 'model',
  /** one sheet's cell at 1/100, the cells side by side */
  cell: [42000, 29700],
  ltscale: 100,
  textStyle: '돋움',
  dimScalesRule:
    "{s} in a style's name is the one of dimScales nearest to the drawing's scale denominator",
  dimScales: [10, 20, 30, 40, 50, 60, 80, 100, 150, 200, 300, 400],
  /** text heights by layer: a word's height on the paper (mm) up to `upTo` goes on `layer` at `height` */
  textSizesUnit:
    'upTo: the height of a figure or capital on the paper, mm (the em is that / 0.80); height: model mm at 1/100',
  textSizes: [
    { upTo: 1.45, layer: '2-Tx_SIZE 1.5', height: 120 },
    { upTo: 2.05, layer: '2-Tx_SIZE 1.5', height: 150 },
    { upTo: 2.9, layer: '2-Tx_SIZE 2.0', height: 200 },
    { upTo: 5.5, layer: '2-Tx_SIZE 3.5', height: 350 },
    { upTo: 99, layer: '2-Tx_SIZE 3.5', height: 600 },
  ],
  /** every word of a block is justified at its middle height; `justify` says left, centre or right */
  justifyVertical: 'middle',
  /** words beside an object, by name: `text.justify` */
  justify: {
    right: 'right-justified at the point',
    'away-from-leader':
      "left-justified 90 to the right of the leader's end, or right-justified 90 to its left, the first line level with the end, the next 270 lower",
  },
  /** what the hand-off did not give for the set: these layers' colour, linetype and weight */
  missing: ['addedLayers.steel', 'addedLayers.T-Steel', 'addedLayers.A-DOOR-plan'],
  /** layers the template lacks: A-DEMO added, the others taken from the office's working x-plan */
  addedLayers: {
    'A-DEMO': { color: 10, linetype: 'HID-100' },
    steel: {},
    'T-Steel': {},
    'A-DOOR-plan': {},
  },
  /** where an insert's base point goes and how it is turned, by name (degrees counter-clockwise) */
  insert: {
    base: {
      centre: "the centre of the mark's circle",
      'level-apex': 'the apex of the triangle on the level line, less 1.73 x the insert scale in x',
      'level-plan': "the centre of the plan level's circle, less 295 x the insert scale in x",
      'box-corner': 'the lower left corner of the box, the box centred on the room',
      'line-start': 'the left end of the title line',
      'entry-middle': "the middle of the triangle's axis, halfway between its tip and its base",
      'cell-corner': "the lower left corner of the sheet's cell",
    },
    rotation: {
      none: 'not turned',
      'tail-to-axis':
        'the direction from the centre to the axis it ends, plus 90; the axis stops at the tail',
      look: 'the way one looks: up 0, left 90, down 180, right 270',
      north: 'the direction of north on the drawing, less 90',
      'way-in': 'the direction into the building, less 180 (the tip points to -x unturned)',
    },
    upright: {
      'place-turns': 'the words stand upright; the place of each turns with the block',
      'place-stays':
        'the words stand upright; the place of each does not turn (a name stays over its number)',
    },
    stretch: {
      'box-to-name':
        'x only: to the width of the name plus 150 in all, never narrower than the block',
    },
  },
  /** the delivered folder: the main file with every sheet over the X files, attached by a path beside it */
  delivery: {
    main: '계획도면(<yymmdd>).dwg',
    folder: 'xref',
    files: ['x-plan', 'x-elev', 'x-section', 'x-detail'],
    attach: '.\\xref\\<file>.dwg',
  },
} as const;

const TEXT = cadStandard.textStyle;
const DIMSTYLE = 'LFTH_{s}';

/** the office's frame: no attributes, so the sheet's title, scales and number are text over it, right-justified */
const FRAME: CadRecord = {
  /* `text` holds for all three; the scale is every scale of the sheet, `1/n, 1/m` */
  words: {
    title: { at: [40850, 3650] },
    scale: { at: [40850, 3050], format: '{value} (A3)' },
    number: { at: [40850, 1250] },
  },
  object: 'block',
  block: 'LIFETHINGSSHEET',
  source: 'office',
  layer: '0-Sheet',
  attributes: [],
  text: { style: TEXT, layer: '2-Tx_SIZE 2.5', height: 200, justify: 'right' },
  insert: {
    scale: 1,
    base: 'cell-corner',
    rotation: 'none',
  },
};

export const cadRecords: Record<string, CadRecord[]> = {
  'grid-bubble': [
    {
      object: 'block',
      block: '축기호',
      source: 'ours',
      layer: '1-SYM_axis',
      lineLayer: '1-SYM_axis',
      attributes: [
        {
          tag: '축',
          from: 'label',
          at: [0, 0],
          height: 200,
          layer: '2-Tx_SIZE 2.0',
          justify: 'center',
        },
      ],
      text: { style: TEXT, layer: '2-Tx_SIZE 2.0', height: 200 },
      insert: {
        scale: 1,
        base: 'centre',
        rotation: 'tail-to-axis',
        upright: 'place-turns',
      },
      definition: [
        { circle: [0, 0, 250] },
        {
          line: [
            [0, -250],
            [0, -500],
          ],
        },
      ],
    },
  ],
  'section-mark': [
    {
      object: 'block',
      block: '단면기호-ATT',
      source: 'ours',
      layer: '1-SYM',
      lineLayer: '1-SYM',
      attributes: [
        {
          tag: '구분',
          from: 'top',
          at: [0, 142],
          height: 175,
          layer: '2-Tx_SIZE 1.5',
          justify: 'center',
        },
        {
          tag: '번호',
          from: 'ref',
          at: [0, -135],
          height: 150,
          layer: '2-Tx_SIZE 1.5',
          justify: 'center',
        },
      ],
      text: { style: TEXT, layer: '2-Tx_SIZE 1.5', height: 150 },
      insert: {
        scale: 1,
        base: 'centre',
        rotation: 'look',
        upright: 'place-stays',
      },
      definition: [
        { circle: [0, 0, 290] },
        {
          line: [
            [-290, 0],
            [290, 0],
          ],
        },
        {
          solid: [
            [0, 410.12],
            [-410.12, 0],
            [410.12, 0],
          ],
          minus: [0, 0, 290],
        },
      ],
    },
  ],
  callout: [
    {
      object: 'block',
      missing: ['block', 'source', 'layer', 'attributes', 'insert'],
    },
  ],
  'level-mark': [
    {
      when: { view: 'section' },
      object: 'block',
      block: '입단면LEVEL(FL)',
      source: 'office',
      layer: '1-SYM_level',
      attributes: [{ from: 'name' }, { from: 'height' }],
      insert: { scale: 50, base: 'level-apex', rotation: 'none' },
      missing: ['attributes.tag'],
    },
    {
      when: { view: 'plan' },
      object: 'block',
      block: 'LEVEL-PL',
      source: 'office',
      layer: '1-SYM_level',
      insert: { scale: 0.5, base: 'level-plan', rotation: 'none' },
      /* the block's first word is the one below (SL), its second the one above (FL) */
      attributes: [{ from: 'height' }, { from: 'name' }],
      missing: ['attributes.tag'],
    },
  ],
  'room-name': [
    {
      when: { mode: 'inside', lines: 'one' },
      object: 'block',
      block: '실명박스(단면)1',
      source: 'office',
      layer: '1-SYM_room',
      attributes: [{ from: 'name' }],
      insert: {
        scale: 50,
        base: 'box-corner',
        rotation: 'none',
        stretch: 'box-to-name',
      },
      missing: ['attributes.tag'],
    },
    {
      when: { mode: 'inside', lines: 'two' },
      object: 'block',
      block: '실명박스-면적',
      source: 'ours',
      layer: '1-SYM_room',
      lineLayer: '1-SYM',
      attributes: [
        {
          tag: '실명',
          from: 'name',
          at: [7.5, 3],
          height: 3,
          layer: '2-Tx_SIZE 1.6',
          justify: 'center',
        },
        {
          tag: '면적',
          from: 'area',
          at: [7.5, -4.8],
          height: 2.4,
          layer: '2-Tx_room',
          justify: 'center',
        },
      ],
      text: { style: TEXT, layer: '2-Tx_room', height: 120 },
      insert: {
        scale: 50,
        base: 'box-corner',
        rotation: 'none',
        stretch: 'box-to-name',
      },
      definition: [
        {
          polyline: [
            [0, 0],
            [15, 0],
            [15, 6],
            [0, 6],
          ],
          closed: true,
          color: 1,
        },
      ],
    },
  ],
  'view-title': [
    {
      when: { form: 'firm' },
      object: 'block',
      block: '도면명',
      source: 'ours',
      layer: '1-SYM',
      lineLayer: '1-SYM',
      attributes: [
        {
          tag: '번호',
          from: 'number',
          at: [-140, 140],
          height: 600,
          layer: '2-Tx_SIZE 3.5',
          justify: 'right',
        },
        {
          tag: '도면명',
          from: 'name',
          at: [0, 325],
          height: 350,
          layer: '2-Tx_SIZE 3.5',
          justify: 'left',
        },
        {
          tag: '축척',
          from: 'scale',
          format: 'SCALE : {value}',
          at: [0, -195],
          height: 150,
          layer: '2-Tx_SIZE 1.5',
          justify: 'left',
        },
      ],
      text: { style: TEXT, layer: '2-Tx_SIZE 3.5', height: 350 },
      insert: { scale: 1, base: 'line-start', rotation: 'none' },
      definition: [
        {
          line: [
            [0, 0],
            [5200, 0],
          ],
        },
      ],
    },
  ],
  'north-arrow': [
    {
      when: { form: 'firm' },
      object: 'block',
      block: '방위',
      source: 'ours',
      layer: '1-SYM',
      lineLayer: '1-SYM',
      attributes: [],
      text: { style: TEXT, layer: '2-Tx_SIZE 3.5', height: 320 },
      insert: {
        scale: 1,
        base: 'centre',
        rotation: 'north',
      },
      definition: [
        { circle: [0, 0, 560] },
        {
          line: [
            [0, -560],
            [0, 560],
          ],
        },
        {
          line: [
            [-560, 0],
            [560, 0],
          ],
        },
        {
          solid: [
            [-35, 0],
            [35, 0],
            [35, 560],
            [-35, 560],
          ],
        },
        { text: 'N', at: [0, 778.4], height: 320, layer: '2-Tx_SIZE 3.5', justify: 'center' },
      ],
    },
  ],
  'entry-mark': [
    {
      when: { medium: 'firm', kind: 'main' },
      object: 'block',
      block: '주출입구',
      source: 'ours',
      layer: '1-SYM',
      lineLayer: '1-SYM',
      attributes: [
        {
          tag: '명칭',
          from: 'value:the entrance name',
          at: [340, 0],
          height: 200,
          layer: '2-Tx_SIZE 2.0',
          justify: 'left',
        },
      ],
      text: { style: TEXT, layer: '2-Tx_SIZE 2.0', height: 200 },
      insert: { scale: 1, base: 'entry-middle', rotation: 'way-in', upright: 'place-turns' },
      definition: [
        {
          solid: [
            [-170, 0],
            [170, 290],
            [170, -290],
          ],
        },
        {
          polyline: [
            [-170, 0],
            [170, 290],
            [170, -290],
          ],
          closed: true,
        },
      ],
    },
    {
      when: { medium: 'firm', kind: 'secondary' },
      object: 'block',
      block: '부출입구',
      source: 'ours',
      layer: '1-SYM',
      lineLayer: '1-SYM',
      attributes: [
        {
          tag: '명칭',
          from: 'value:the entrance name',
          place: 'given',
          at: [340, 0],
          height: 150,
          layer: '2-Tx_SIZE 1.5',
          justify: 'left',
        },
      ],
      text: { style: TEXT, layer: '2-Tx_SIZE 1.5', height: 150 },
      insert: {
        scale: 1,
        base: 'entry-middle',
        rotation: 'way-in',
        upright: 'place-turns',
      },
      definition: [
        {
          polyline: [
            [-122.4, 0],
            [122.4, 208.8],
            [122.4, -208.8],
          ],
          closed: true,
        },
      ],
    },
  ],
  'sheet-frame': [FRAME],
  'title-block': [{ object: 'block', sameAs: 'sheet-frame' }],
  dimension: [
    {
      when: { side: 'outer' },
      object: 'dimension',
      layer: '1-Dim_axis',
      dimstyle: DIMSTYLE,
    },
    {
      when: { side: 'inner' },
      object: 'dimension',
      layer: '1-Dim_axis-in',
      dimstyle: 'LFTH_{s}(I)',
    },
  ],
  'leader-label': [
    {
      when: { medium: 'firm' },
      object: 'leader',
      layer: '2-SYM_arrow',
      dimstyle: DIMSTYLE,
      leader: { arrow: 150, dot: 84, dotBlock: 'DOT' },
      text: { style: TEXT, layer: '2-Tx_SIZE 1.5', height: 150, justify: 'away-from-leader' },
    },
  ],
  'note-leader': [
    {
      object: 'leader',
      layer: '2-SYM_arrow',
      dimstyle: DIMSTYLE,
      leader: { arrow: 150, dot: 84, dotBlock: 'DOT' },
      text: { style: TEXT, layer: '2-Tx_SIZE 1.5', height: 150, justify: 'away-from-leader' },
    },
  ],
  hatch: [
    {
      object: 'hatch',
      layer: 'A-HATCH-earth',
      missing: ['pattern'],
    },
  ],
  material: [
    {
      object: 'hatch',
      layer: 'A-HATCH',
      layers: {
        concrete: 'T-Concrete-ha',
        steel: 'T-Metal-ha',
        insulation: 'T-Insulation-ha',
        earth: 'A-HATCH-earth',
      },
      fills: {
        '#555': 250,
        '#8f8f8f': 252,
        '#bbb': 253,
        '#bdbdbd': 253,
        '#d4d4d4': 254,
        '#d9d9d9': 254,
        '#f1f1f1': 254,
      },
      missing: ['pattern'],
    },
  ],
};
