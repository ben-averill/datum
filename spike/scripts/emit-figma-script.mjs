// Inlines the generated variable payload and the Button bindings into the Figma plugin template.
// Output: dist/figma/build.js, passed to the Figma Console MCP figma_execute tool.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '..');
const payload = JSON.parse(readFileSync(resolve(ROOT, 'dist/figma/variables.json'), 'utf8'));
const spec = JSON.parse(readFileSync(resolve(ROOT, 'figma/button.spike.json'), 'utf8'));
delete spec.$comment;
const code = readFileSync(resolve(ROOT, 'figma/build.template.js'), 'utf8')
  .replace('__PAYLOAD__', JSON.stringify(payload))
  .replace('__SPEC__', JSON.stringify(spec));
writeFileSync(resolve(ROOT, 'dist/figma/build.js'), code);
console.log(`dist/figma/build.js: ${code.length} chars`);
