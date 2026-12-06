// Stage validate-tokens: checks the resolver document, then resolves every permutation of brand, theme,
// and density through Style Dictionary, so a broken reference in any combination is caught.
// Later milestone 2 tasks add completeness, the cross-axis rule, contrast, and naming checks here.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import type { Inputs, Resolver } from '../lib/tokens/resolver.ts';
import { RESOLVER_PATH, loadResolver, permutationKey, permutations } from '../lib/tokens/resolver.ts';
import type { TokenRecord } from '../lib/tokens/style-dictionary.ts';
import { resolvePermutation } from '../lib/tokens/style-dictionary.ts';

export interface Permutation {
  key: string;
  inputs: Inputs;
  tokens: TokenRecord[];
}

export interface TokenResult {
  /** False when the repo has no tokens yet (no tokens/resolver.json). */
  present: boolean;
  resolver?: Resolver;
  permutations: Permutation[];
  issues: Issue[];
}

const relPath = (root: string, abs: string) => abs.slice(root.length + 1).replaceAll('\\', '/');

// Root-level $description collides when Style Dictionary merges files (ADR 001).
function fileIssues(root: string, resolver: Resolver): Issue[] {
  const files = [...new Set(resolver.order.flatMap((o) => (o.kind === 'set' ? o.files : Object.values(o.contexts).flat())))];
  return files.flatMap((abs): Issue[] => {
    const file = relPath(root, abs);
    let doc: unknown;
    try {
      doc = JSON.parse(readFileSync(abs, 'utf8'));
    } catch (e) {
      return [{ severity: 'error', file, field: '', expected: 'valid JSON', fix: `fix the syntax error: ${e instanceof Error ? e.message : String(e)}` }];
    }
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return [{ severity: 'error', file, field: '', expected: 'a JSON object of token groups', fix: 'wrap the tokens in an object' }];
    return Object.keys(doc)
      .filter((k) => k.startsWith('$'))
      .map((k) => ({ severity: 'error' as const, file, field: k, expected: 'only token groups at the root of a token file', fix: `remove "${k}" from the root; it collides when files merge. Put file notes in tokens/AGENTS.md` }));
  });
}

export async function validateTokens(root: string): Promise<TokenResult> {
  if (!existsSync(join(root, RESOLVER_PATH))) return { present: false, permutations: [], issues: [] };
  const { resolver, issues } = loadResolver(root);
  if (!resolver) return { present: true, permutations: [], issues };
  issues.push(...fileIssues(root, resolver));
  if (issues.length) return { present: true, resolver, permutations: [], issues };

  const results: Permutation[] = [];
  const seen = new Set<string>();
  for (const inputs of permutations(resolver)) {
    const key = permutationKey(inputs);
    const label = Object.entries(inputs).map(([k, v]) => `${k} ${v}`).join(', ');
    const r = await resolvePermutation(root, resolver, inputs, label);
    results.push({ key, inputs, tokens: r.tokens });
    for (const i of r.issues) {
      // The same broken reference usually fails several permutations; report it once.
      const id = `${i.file}|${i.field}|${i.expected.replace(/ in .*$/, '')}`;
      if (!seen.has(id)) {
        seen.add(id);
        issues.push(i);
      }
    }
  }
  return { present: true, resolver, permutations: results, issues };
}
