import fs from 'node:fs';
import { expect, test } from 'vitest';
import { cadRecords, cadStandard } from '../src/lib/drawing/cad-records';

/* the file the converter to the office's DWG reads is the records as they stand: run scripts/export-catalog.ts */
test('cad.json is the CAD records as generated', () => {
  const file = JSON.parse(
    fs.readFileSync(new URL('../src/lib/catalog/cad.json', import.meta.url), 'utf8'),
  );
  expect(file.parts).toEqual(JSON.parse(JSON.stringify(cadRecords)));
  expect(file.standard).toEqual(JSON.parse(JSON.stringify(cadStandard)));
});
