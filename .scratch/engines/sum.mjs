import fs from 'node:fs';
const r = JSON.parse(fs.readFileSync(process.argv[2]));
console.log((r.testErrors || []).length, (r.testErrors || []).slice(0, 6));
for (const [k, v] of Object.entries(r.samples).slice(0, 40)) console.log(k, v.failed || '', v.errors || '', v.look?.length, Object.keys(v.act || {}).length);
const a = Object.values(r.samples).find((v) => Object.keys(v.act || {}).length)?.act; console.log(JSON.stringify(a).slice(0, 1200));
