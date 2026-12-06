// ds build: validates the tokens, then resolves every permutation of the resolver.
// m2-resolver stops at resolving; the CSS, TypeScript, Figma, and Swift outputs arrive in later
// milestone 2 tasks and are written to packages/tokens/.

import { validateTokens } from '../stages/validate-tokens.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';

export async function runBuild(root: string, opts: { json: boolean }): Promise<number> {
  const result = await validateTokens(root);
  const ok = result.present && !hasErrors(result.issues);
  const permutations = result.permutations.map((p) => ({ key: p.key, inputs: p.inputs, tokens: p.tokens.length }));
  if (opts.json) {
    console.log(JSON.stringify({ ok, summary: summarize(result.issues), permutations, issues: result.issues }, null, 2));
  } else if (!result.present) {
    console.log('ds build: no tokens/resolver.json, so there is nothing to build');
  } else {
    for (const i of result.issues) console.log(formatIssue(i));
    if (ok) for (const p of permutations) console.log(`  ${p.key}: ${p.tokens} tokens`);
    console.log(ok
      ? `ds build: resolved ${permutations.length} permutations (${summarize(result.issues)})`
      : `ds build: failed (${summarize(result.issues)})`);
  }
  return ok ? 0 : 1;
}
