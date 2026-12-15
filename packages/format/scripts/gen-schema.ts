// Writes schema/baton-1.0.schema.json from the Zod schema. Run: pnpm --filter @baton/format gen:schema
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildJsonSchema } from '../src/jsonSchema';

const outFile = fileURLToPath(new URL('../schema/baton-1.0.schema.json', import.meta.url));
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(buildJsonSchema(), null, 2) + '\n');
console.log(`Wrote ${outFile}`);
