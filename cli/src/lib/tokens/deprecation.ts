// Deprecated tokens (ADR 042). A bindable token is deprecated with DTCG's own `$deprecated`, a string giving the
// reason, and may name its replacement with "$extensions": { "org.datum.replaced-by": "<token path>" }. A rename
// keeps the old name as an alias: its $value references the replacement. Every file that defines the token marks it
// the same way. Primitives and brand slots are internal, so they are changed or removed freely, never deprecated.

import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import type { Issue } from '../issues.ts';
import type { Resolver } from './resolver.ts';
import type { TokenRecord } from './style-dictionary.ts';
import type { TokenInfo } from './tiers.ts';
import { BINDABLE } from './tiers.ts';
import { definitionOf } from './definitions.ts';

export const REPLACED_BY = 'org.datum.replaced-by';

export interface Deprecation {
  /** Why, written for people. */
  reason: string;
  /** What to use instead: a token path, or a component, prop, value, or glyph name. */
  replacement?: string;
  /** For a component, prop, or value: a note for what cannot be generated in the migration guide. */
  migration?: string;
}

/** The deprecation a resolved token carries, if any. Assumes checkTokenSources passed. */
export function tokenDeprecation(t: Pick<TokenRecord, 'deprecated' | 'extensions'>): Deprecation | undefined {
  if (typeof t.deprecated !== 'string') return undefined;
  const replacement = t.extensions?.[REPLACED_BY];
  return { reason: t.deprecated, ...(typeof replacement === 'string' ? { replacement } : {}) };
}

/** Every deprecated token of one permutation (each permutation marks the same tokens). */
export function deprecatedTokens(tokens: TokenRecord[]): Map<string, Deprecation> {
  return new Map(tokens.flatMap((t) => { const d = tokenDeprecation(t); return d ? [[t.path, d] as const] : []; }));
}

const rel = (root: string, abs: string) => relative(root, abs).replaceAll('\\', '/');

/** The markers in the source files: well formed, on tokens only, and the same in every file that defines a token. */
export function checkTokenSources(root: string, resolver: Resolver): Issue[] {
  const issues: Issue[] = [];
  const seen = new Map<string, { file: string; mark: string }>();
  const files = [...new Set(resolver.order.flatMap((o) => (o.kind === 'set' ? o.files : Object.values(o.contexts).flat())))];
  for (const abs of files) {
    if (definitionOf(abs)) continue;
    const file = rel(root, abs);
    const err = (field: string, expected: string, fix: string) => issues.push({ severity: 'error', file, field, expected, fix });
    const walk = (node: unknown, path: string[]) => {
      if (!node || typeof node !== 'object') return;
      const n = node as Record<string, unknown>;
      const at = path.join('.');
      const replacement = (n.$extensions as Record<string, unknown> | undefined)?.[REPLACED_BY];
      if (!('$value' in n)) {
        if ('$deprecated' in n) err(`${at}.$deprecated`, 'a deprecation on a token, not a group', 'mark each token in the group with its own $deprecated and replacement');
        for (const [k, v] of Object.entries(n)) if (!k.startsWith('$')) walk(v, [...path, k]);
        return;
      }
      if ('$deprecated' in n && (typeof n.$deprecated !== 'string' || !n.$deprecated.trim())) {
        err(`${at}.$deprecated`, 'a string giving the reason it is deprecated', 'write why, for the people migrating, for example "Renamed to color.text.primary."');
      }
      if (replacement !== undefined && !('$deprecated' in n)) err(`${at}.$extensions.${REPLACED_BY}`, 'a replacement only on a deprecated token', 'add $deprecated with the reason, or remove the replacement');
      if (replacement !== undefined && typeof replacement !== 'string') err(`${at}.$extensions.${REPLACED_BY}`, 'the path of the token to use instead', 'write the path, for example "color.text.primary"');
      const mark = JSON.stringify([n.$deprecated ?? null, replacement ?? null]);
      const before = seen.get(at);
      if (!before) seen.set(at, { file, mark });
      else if (before.mark !== mark) err(`${at}.$deprecated`, `the same $deprecated and ${REPLACED_BY} in every file that defines ${at}, as in ${before.file}`, `copy the marker from ${before.file}, or remove it from both`);
    };
    walk(JSON.parse(readFileSync(abs, 'utf8')), []);
  }
  return issues;
}

/** Against the resolved tokens: only bindable tokens are deprecated, and a replacement is a live bindable token of the same type. */
export function checkTokenReplacements(tokens: TokenRecord[], info: Map<string, TokenInfo>): Issue[] {
  const issues: Issue[] = [];
  const deprecated = deprecatedTokens(tokens);
  for (const t of tokens) {
    const d = deprecated.get(t.path);
    if (!d) continue;
    const err = (field: string, expected: string, fix: string) => issues.push({ severity: 'error', file: t.file, field: `${t.path}.${field}`, expected, fix });
    const tier = info.get(t.path)?.tier;
    if (tier && !BINDABLE.includes(tier)) err('$deprecated', `a semantic or shared-tier token; ${t.path} is a ${tier === 'brand' ? 'brand slot' : 'primitive'}, which only tokens reference`, 'change or remove it directly; only the tokens components and apps bind are deprecated');
    if (!d.replacement) continue;
    const r = info.get(d.replacement);
    const field = `$extensions.${REPLACED_BY}`;
    if (!r) err(field, `a token that exists, but there is no ${d.replacement}`, 'name a semantic or shared-tier token, or remove the replacement');
    else if (!BINDABLE.includes(r.tier)) err(field, `a semantic or shared-tier token, but ${d.replacement} is not one`, 'name the semantic or shared-tier token that apps should bind');
    else if (r.type !== t.type) err(field, `a ${t.type} token, but ${d.replacement} is a ${r.type}`, 'name a token of the same type');
    else if (deprecated.has(d.replacement)) err(field, `a token that is not deprecated itself, but ${d.replacement} is`, `name what ${d.replacement} is replaced by, ${deprecated.get(d.replacement)!.replacement ?? 'or another token'}`);
  }
  return issues;
}
