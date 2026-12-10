// Keeps plan.json in step with the registry.
//   node components/ui/tools/sync-plan.mjs            (run export-catalog.mjs first)
// plan.json is the agreed list of topics and element ids in page order. Every element has its
// Korean name, its term and its appearance keywords there, also before it is built:
//   written: true   the element is in the registry; name and keywords are copied from catalog.json
//   written: false  a draft name and keywords, used as the starting point when the topic is written
// Ids never change once a project uses them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const planFile = path.join(dir, 'plan.json');
const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(dir, 'catalog.json'), 'utf8'));
const drafts = fs.existsSync(path.join(dir, 'tools', 'plan-drafts.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'tools', 'plan-drafts.json'), 'utf8')) : {};
const built = new Map(catalog.topics.flatMap(t => t.items.map(i => [i.id, i])));
const builtTopics = new Map(catalog.topics.map(t => [t.id, t]));

let written = 0, draft = 0, bare = [];
for (const t of plan.topics) {
  const reg = builtTopics.get(t.id);
  if (reg) { t.ko = reg.ko; t.en = reg.en; }
  t.written = !!reg;
  t.items = t.items.map(it => {
    const id = typeof it === 'string' ? it : it.id;
    const r = built.get(id);
    if (r) { written++; return { id, ko: r.ko, en: r.en, keywords: r.keywords, written: true }; }
    const d = drafts[id] || (typeof it === 'object' ? it : null);
    if (!d || !d.ko || !(d.keywords || []).length) { bare.push(id); return { id, written: false }; }
    draft++;
    return { id, ko: d.ko, en: d.en, keywords: d.keywords, written: false };
  });
  /* an element the registry has but the plan does not would be a renamed id: say so */
  if (reg) reg.items.forEach(i => { if (!t.items.some(x => x.id === i.id)) console.log(`not in the plan: ${t.id} / ${i.id}`); });
}
plan.note = 'The agreed list of topics and element ids, in page order, each with its Korean name, term and appearance keywords. written: true means the registry (catalog.json) describes it and this entry is a copy; written: false is a draft to start from. Ids never change once a project uses them. Refreshed by tools/sync-plan.mjs.';
fs.writeFileSync(planFile, JSON.stringify(plan, null, 2) + '\n');
console.log(`plan.json: ${plan.topics.length} topics, ${written} elements written, ${draft} with a draft name${bare.length ? ', without a name: ' + bare.join(', ') : ''}`);
