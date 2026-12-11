// Keeps plan.json in step with the registry.
//   node scripts/sync-plan.ts            (run export-catalog.mjs first)
// plan.json is the agreed list of topics and element ids in page order. Every element has its
// Korean name, its term and its appearance keywords there, also before it is built:
//   written: true   the element is in the registry; name and keywords are copied from catalog.json
//   written: false  a draft name and keywords, used as the starting point when the topic is written
// Ids never change once a project uses them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** an element as plan.json keeps it (an older plan may list a bare id) */
interface PlanItem {
  id: string;
  ko?: string;
  en?: string;
  keywords?: string[];
  written?: boolean;
}
interface PlanTopic {
  id: string;
  ko?: string;
  en?: string;
  written?: boolean;
  items: (string | PlanItem)[];
}
interface Plan {
  note?: string;
  topics: PlanTopic[];
}
/** what this tool reads of catalog.json */
interface CatalogItem {
  id: string;
  ko: string;
  en: string;
  keywords: string[];
}
interface CatalogTopic {
  id: string;
  ko: string;
  en: string;
  items: CatalogItem[];
}
interface Catalog {
  topics: CatalogTopic[];
}

const dir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'src',
  'lib',
  'catalog',
);
const planFile = path.join(dir, 'plan.json');
const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;
const plan = readJson<Plan>(planFile);
const catalog = readJson<Catalog>(path.join(dir, 'catalog.json'));
const drafts: Record<string, PlanItem> = fs.existsSync(path.join(dir, 'plan-drafts.json'))
  ? readJson(path.join(dir, 'plan-drafts.json'))
  : {};
const built = new Map(catalog.topics.flatMap((t) => t.items.map((i) => [i.id, i] as const)));
const builtTopics = new Map(catalog.topics.map((t) => [t.id, t]));

let written = 0,
  draft = 0;
const bare: string[] = [];
for (const t of plan.topics) {
  const reg = builtTopics.get(t.id);
  if (reg) {
    t.ko = reg.ko;
    t.en = reg.en;
  }
  t.written = !!reg;
  const items: PlanItem[] = t.items.map((it) => {
    const id = typeof it === 'string' ? it : it.id;
    const r = built.get(id);
    if (r) {
      written++;
      return { id, ko: r.ko, en: r.en, keywords: r.keywords, written: true };
    }
    const d = drafts[id] || (typeof it === 'object' ? it : null);
    if (!d || !d.ko || !(d.keywords || []).length) {
      bare.push(id);
      return { id, written: false };
    }
    draft++;
    return { id, ko: d.ko, en: d.en, keywords: d.keywords, written: false };
  });
  t.items = items;
  /* an element the registry has but the plan does not would be a renamed id: say so */
  if (reg)
    reg.items.forEach((i) => {
      if (!items.some((x) => x.id === i.id)) console.log(`not in the plan: ${t.id} / ${i.id}`);
    });
}
/* The note keeps naming tools/sync-plan.mjs: plan.json is the catalogue's data and changes with the catalogue's step
   of the restructure (docs/restructure-plan.md), not here, so this tool's output stays the same. */
plan.note =
  'The agreed list of topics and element ids, in page order, each with its Korean name, term and appearance keywords. written: true means the registry (catalog.json) describes it and this entry is a copy; written: false is a draft to start from. Ids never change once a project uses them. Refreshed by tools/sync-plan.mjs.';
fs.writeFileSync(planFile, JSON.stringify(plan, null, 2) + '\n');
console.log(
  `plan.json: ${plan.topics.length} topics, ${written} elements written, ${draft} with a draft name${bare.length ? ', without a name: ' + bare.join(', ') : ''}`,
);
