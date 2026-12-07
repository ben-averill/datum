// ds build: validates the tokens and the icon set, then writes the generated packages: packages/tokens/
// (every permutation of the resolver as CSS, TypeScript, the Figma variable payload, and Swift) and
// packages/icons/ (the curated Lucide glyphs). With --check it writes nothing and fails when a committed
// package does not match its source.

import { validateTokens } from '../stages/validate-tokens.ts';
import { buildTokens, checkOutputs, writeOutputs } from '../stages/build-tokens.ts';
import { validateIcons } from '../stages/validate-icons.ts';
import { buildIcons, checkIcons, writeIcons } from '../stages/build-icons.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';

export async function runBuild(root: string, opts: { json: boolean; check?: boolean }): Promise<number> {
  const result = await validateTokens(root);
  const icons = validateIcons(root);
  const issues = [...result.issues, ...icons.issues];
  let tokenFiles = new Map<string, string>();
  let iconFiles = new Map<string, string>();
  if (result.present && !hasErrors(result.issues)) {
    const out = buildTokens(root, result);
    issues.push(...out.issues);
    tokenFiles = out.files;
  }
  if (icons.set && !hasErrors(icons.issues)) iconFiles = buildIcons(icons.set);
  let files: string[] = [];
  if (!hasErrors(issues)) {
    if (opts.check) issues.push(...(tokenFiles.size ? checkOutputs(root, tokenFiles) : []), ...(iconFiles.size ? checkIcons(root, iconFiles) : []));
    else files = [...(tokenFiles.size ? writeOutputs(root, tokenFiles) : []), ...(iconFiles.size ? writeIcons(root, iconFiles) : [])];
  }
  const present = result.present || icons.present;
  const ok = present && !hasErrors(issues);
  const permutations = result.permutations.map((p) => ({ key: p.key, inputs: p.inputs, tokens: p.tokens.length }));
  const glyphs = Object.keys(icons.set?.icons ?? {}).length;
  const verb = opts.check ? 'checked' : 'wrote';
  if (opts.json) {
    console.log(JSON.stringify({ ok, summary: summarize(issues), permutations, glyphs, files, issues }, null, 2));
  } else if (!present) {
    console.log('ds build: no tokens/resolver.json or icons/icons.yaml, so there is nothing to build');
  } else {
    for (const i of issues) console.log(formatIssue(i));
    if (ok) for (const f of files) console.log(`  ${f}`);
    const parts = [
      ...(result.present ? [`resolved ${permutations.length} permutations, ${verb} packages/tokens/`] : []),
      ...(icons.present ? [`${verb} packages/icons/ (${glyphs} glyph${glyphs === 1 ? '' : 's'})`] : []),
    ];
    console.log(ok ? `ds build: ${parts.join('; ')} (${summarize(issues)})` : `ds build: failed (${summarize(issues)})`);
  }
  return ok ? 0 : 1;
}
