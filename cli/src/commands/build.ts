// ds build: validates the tokens, the icon set, and the specs, then writes the generated packages:
// packages/tokens/ (every permutation of the resolver as CSS, TypeScript, the Figma variable payload, and
// Swift), packages/icons/ (the curated Lucide glyphs), and packages/specs/ (each spec's resolved table).
// With --check it writes nothing and fails when a committed package does not match its source.

import { takeChanged } from '../lib/outputs.ts';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { validateTokens } from '../stages/validate-tokens.ts';
import { buildTokens, checkOutputs, writeOutputs } from '../stages/build-tokens.ts';
import { glyphsOf, validateIcons } from '../stages/validate-icons.ts';
import { buildIcons, checkIcons, writeIcons } from '../stages/build-icons.ts';
import { tokensFor, validateSpecs } from '../stages/validate-specs.ts';
import { buildSpecTables, checkSpecTables, writeSpecTables } from '../stages/expand-specs.ts';
import { SPECS_DIR } from '../lib/specs.ts';
import type { Issue } from '../lib/issues.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';
import { packageVersion } from '../lib/release.ts';

interface Package {
  files: Map<string, string>;
  write: (root: string, files: Map<string, string>) => string[];
  check: (root: string, files: Map<string, string>) => Issue[];
  summary: string;
}

export async function runBuild(root: string, opts: { json: boolean; check?: boolean }): Promise<number> {
  const verb = opts.check ? 'checked' : 'wrote';
  const tokens = await validateTokens(root);
  const icons = validateIcons(root);
  const specsPresent = existsSync(join(root, SPECS_DIR));
  const specs = specsPresent ? validateSpecs(root, tokensFor(root, tokens), glyphsOf(icons)) : undefined;
  const issues = [...tokens.issues, ...icons.issues, ...(specs?.issues ?? [])];
  const packages: Package[] = [];

  if (tokens.present && !hasErrors(tokens.issues)) {
    const out = buildTokens(root, tokens);
    issues.push(...out.issues);
    packages.push({ files: out.files, write: writeOutputs, check: checkOutputs, summary: `resolved ${tokens.permutations.length} permutations, ${verb} packages/tokens/` });
  }
  const glyphs = Object.keys(icons.set?.icons ?? {}).length;
  if (icons.set && !hasErrors(icons.issues)) {
    packages.push({ files: buildIcons(icons.set, packageVersion(root)), write: writeIcons, check: checkIcons, summary: `${verb} packages/icons/ (${glyphs} glyph${glyphs === 1 ? '' : 's'})` });
  }
  const tables = specs?.tables.size ?? 0;
  if (specs && !hasErrors(specs.issues)) {
    packages.push({ files: buildSpecTables(specs.tables), write: writeSpecTables, check: checkSpecTables, summary: `${verb} packages/specs/ (${tables} resolved table${tables === 1 ? '' : 's'})` });
  }

  let files: string[] = [];
  if (!hasErrors(issues)) {
    if (opts.check) for (const p of packages) issues.push(...p.check(root, p.files));
    else files = packages.flatMap((p) => p.write(root, p.files));
  }
  const present = tokens.present || icons.present || specsPresent;
  const ok = present && !hasErrors(issues);
  const permutations = tokens.permutations.map((p) => ({ key: p.key, inputs: p.inputs, tokens: p.tokens.length }));
  if (opts.json) {
    console.log(JSON.stringify({ ok, summary: summarize(issues), permutations, glyphs, tables, files, issues }, null, 2));
  } else if (!present) {
    console.log('ds build: no tokens/resolver.json, icons/icons.yaml, or specs/, so there is nothing to build');
  } else {
    for (const i of issues) console.log(formatIssue(i));
    const touched = takeChanged(root);
    if (ok) for (const f of touched) console.log(`  ${f}`);
    const count = opts.check ? '' : `; ${touched.length || 'no'} file${touched.length === 1 ? '' : 's'} changed`;
    console.log(ok ? `ds build: ${packages.map((p) => p.summary).join('; ')}${count} (${summarize(issues)})` : `ds build: failed (${summarize(issues)})`);
  }
  return ok ? 0 : 1;
}
