// Guard against combination gaps: every context of a modifier must define exactly the same token names.
// Usage: node scripts/check-completeness.mjs <resolver.json>
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { loadResolver } from './resolver.mjs';

const names = (node, path = [], out = new Set()) => {
  if (node && typeof node === 'object' && '$value' in node) return out.add(path.join('.'));
  for (const [k, v] of Object.entries(node ?? {})) if (!k.startsWith('$') && v && typeof v === 'object') names(v, [...path, k], out);
  return out;
};

const r = loadResolver(process.argv[2] ?? 'tokens/resolver.json');
const errors = [];
for (const mod of r.order.filter((o) => o.kind === 'modifier')) {
  const byCtx = Object.fromEntries(Object.entries(mod.contexts).map(([ctx, files]) => {
    const all = new Set();
    for (const f of files) names(JSON.parse(readFileSync(f, 'utf8'))).forEach((n) => all.add(n));
    return [ctx, { all, file: relative(process.cwd(), files.at(-1)) }];
  }));
  const union = new Set(Object.values(byCtx).flatMap((c) => [...c.all]));
  for (const [ctx, { all, file }] of Object.entries(byCtx)) {
    for (const n of union) if (!all.has(n)) {
      const has = Object.entries(byCtx).filter(([, c]) => c.all.has(n)).map(([k]) => k);
      errors.push({ file, field: n, expected: `a value for ${mod.name}=${ctx} because ${has.join(', ')} define it`, fix: `add ${n} to ${file}, or remove it from every ${mod.name} context` });
    }
  }
}
const json = process.argv.includes('--json');
if (json) console.log(JSON.stringify({ ok: errors.length === 0, errors }, null, 2));
else if (errors.length) errors.forEach((e) => console.error(`${e.file} ${e.field}: expected ${e.expected}. Fix: ${e.fix}`));
else console.log('completeness: every modifier context defines the same tokens');
process.exitCode = errors.length ? 1 : 0;
