// ds build: validates the tokens, resolves every permutation of the resolver, and writes the token
// package (packages/tokens/). With --check it writes nothing and fails when the committed package does
// not match the source. CSS, TypeScript, and the Figma variable payload exist today; Swift follows in milestone 2.

import { validateTokens } from '../stages/validate-tokens.ts';
import { buildTokens, checkOutputs, writeOutputs } from '../stages/build-tokens.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';

export async function runBuild(root: string, opts: { json: boolean; check?: boolean }): Promise<number> {
  const result = await validateTokens(root);
  const issues = [...result.issues];
  let files: string[] = [];
  if (result.present && !hasErrors(issues)) {
    const out = buildTokens(root, result);
    issues.push(...out.issues);
    if (!hasErrors(issues)) {
      if (opts.check) issues.push(...checkOutputs(root, out.files));
      else files = writeOutputs(root, out.files);
    }
  }
  const ok = result.present && !hasErrors(issues);
  const permutations = result.permutations.map((p) => ({ key: p.key, inputs: p.inputs, tokens: p.tokens.length }));
  const verb = opts.check ? 'checked' : 'wrote';
  if (opts.json) {
    console.log(JSON.stringify({ ok, summary: summarize(issues), permutations, files, issues }, null, 2));
  } else if (!result.present) {
    console.log('ds build: no tokens/resolver.json, so there is nothing to build');
  } else {
    for (const i of issues) console.log(formatIssue(i));
    if (ok) for (const f of files) console.log(`  ${f}`);
    console.log(ok
      ? `ds build: resolved ${permutations.length} permutations, ${verb} packages/tokens/ (${summarize(issues)})`
      : `ds build: failed (${summarize(issues)})`);
  }
  return ok ? 0 : 1;
}
