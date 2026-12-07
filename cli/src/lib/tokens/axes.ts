// Axis checks on the token source, before anything is resolved (ADR 001).
//
// Completeness: every context of a modifier defines the same token names with the same types, so no
// brand, theme, or density combination falls back to a missing value. A token belongs to one layer:
// two modifiers defining the same name would make the result depend on resolution order.
//
// Cross-axis rule: CSS substitutes var() where a custom property is declared, so the build re-declares
// tokens that reference another axis wherever any axis is set. That only works when the token's
// authored value is the same in every context of its own axis. A token whose value differs per context
// and references another modifier axis would stop following that axis in nested regions, so it fails.
// Theme colors are exempt: the CSS build folds light and dark into one light-dark() value.

import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import type { Issue } from '../issues.ts';
import type { ModifierLayer, Resolver } from './resolver.ts';
import { layerOf, permutations, sourcesFor } from './resolver.ts';
import { expandSource } from './definitions.ts';

export interface SourceToken {
  type?: string;
  value: unknown;
  file: string;
  /** The org.datum.css marker, inherited from enclosing groups; the nearest one wins. */
  css?: unknown;
}

export const CSS_KEY = 'org.datum.css';

const rel = (root: string, abs: string) => relative(root, abs).replaceAll('\\', '/');

/** Every token in a source file, by dotted path, with its type and CSS marker inherited from enclosing groups. */
export function readSourceTokens(root: string, file: string): Map<string, SourceToken> {
  const out = new Map<string, SourceToken>();
  const doc = expandSource(file, JSON.parse(readFileSync(file, 'utf8')));
  const walk = (node: unknown, path: string[], type?: string, css?: unknown) => {
    if (!node || typeof node !== 'object') return;
    const n = node as Record<string, unknown>;
    const t = typeof n.$type === 'string' ? n.$type : type;
    const ext = n.$extensions as Record<string, unknown> | undefined;
    const c = ext && CSS_KEY in ext ? ext[CSS_KEY] : css;
    if ('$value' in n) {
      out.set(path.join('.'), { type: t, value: n.$value, file: rel(root, file), ...(c === undefined ? {} : { css: c }) });
      return;
    }
    for (const [k, v] of Object.entries(n)) if (!k.startsWith('$')) walk(v, [...path, k], t, c);
  };
  walk(doc, []);
  return out;
}

/** Token paths referenced by an authored value, for example "{brand.accent.600}" gives brand.accent.600. */
export function references(value: unknown): string[] {
  return [...JSON.stringify(value ?? null).matchAll(/\{([^{}"]+)\}/g)].map((m) => m[1]!);
}

const THEME = 'theme';
const PRIMITIVE_SET = 'primitives';
const PRIMITIVE_ROOTS = ['palette', 'dimension', 'font'];
const BRAND = 'brand';
const SEGMENT = /^[a-z0-9][a-z0-9-]*$/;

/**
 * Naming: lowercase dot-separated segments, and each tier keeps to its layer. Primitive roots
 * (palette, dimension, font) live only in the primitive set, and brand slots only in the brand axis,
 * so a name alone tells which tier a token belongs to.
 */
export function checkNames(root: string, resolver: Resolver): Issue[] {
  const issues: Issue[] = [];
  const seen = new Set<string>();
  for (const layer of resolver.order) {
    const files = layer.kind === 'set' ? layer.files : Object.values(layer.contexts).flat();
    for (const f of files) {
      for (const [path, t] of readSourceTokens(root, f)) {
        const id = `${t.file}|${path}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const bad = path.split('.').find((s) => !SEGMENT.test(s));
        if (bad !== undefined) {
          issues.push({ severity: 'error', file: t.file, field: path, expected: `lowercase segments of letters, digits, and hyphens, but "${bad}" is not`, fix: `rename "${bad}", for example to "${bad.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')}"` });
          continue;
        }
        const top = path.split('.')[0]!;
        const isPrimitiveLayer = layer.kind === 'set' && layer.name === PRIMITIVE_SET;
        if (PRIMITIVE_ROOTS.includes(top) !== isPrimitiveLayer) {
          issues.push({
            severity: 'error',
            file: t.file,
            field: path,
            expected: isPrimitiveLayer ? `a primitive name starting with ${PRIMITIVE_ROOTS.join(', ')}` : `a non-primitive name, because ${top}.* is reserved for the primitive set`,
            fix: isPrimitiveLayer ? 'move this token out of the primitive set, or rename it under a primitive root' : 'reference the primitive instead of redefining it here, or pick a semantic name',
          });
        }
        const isBrandLayer = layer.kind === 'modifier' && layer.name === BRAND;
        if ((top === BRAND) !== isBrandLayer) {
          issues.push({
            severity: 'error',
            file: t.file,
            field: path,
            expected: isBrandLayer ? 'a brand slot named brand.*' : 'a name outside brand.*, which is reserved for the brand axis',
            fix: isBrandLayer ? `rename it to brand.${path}` : 'move it to the brand files, or rename it',
          });
        }
      }
    }
  }
  return issues;
}

/**
 * A token is defined once per combination. Style Dictionary treats a second definition as a collision,
 * and with warnings as errors it crashes the process instead of reporting, so this runs first.
 * Two modifiers defining the same name is reported by checkAxes, with the axis explanation.
 */
export function checkCollisions(root: string, resolver: Resolver): Issue[] {
  const issues: Issue[] = [];
  const layers = layerOf(resolver);
  const tokensOf = new Map<string, string[]>();
  const pathsIn = (f: string) => tokensOf.get(f) ?? (tokensOf.set(f, [...readSourceTokens(root, f).keys()]), tokensOf.get(f)!);
  const reported = new Set<string>();
  for (const inputs of permutations(resolver)) {
    const first = new Map<string, string>();
    for (const f of sourcesFor(resolver, inputs)) {
      for (const p of pathsIn(f)) {
        const prev = first.get(p);
        if (!prev) { first.set(p, f); continue; }
        const a = layers.get(prev)!;
        const b = layers.get(f)!;
        if (a.kind === 'modifier' && b.kind === 'modifier' && a.name !== b.name) continue;
        const id = `${p}|${prev}|${f}`;
        if (reported.has(id)) continue;
        reported.add(id);
        issues.push({ severity: 'error', file: rel(root, f), field: p, expected: `a token defined once, but ${rel(root, prev)} also defines it`, fix: `keep one definition; reference ${p} from the other file if it needs the value` });
      }
    }
  }
  return issues;
}

export function checkAxes(root: string, resolver: Resolver): Issue[] {
  const issues: Issue[] = [];
  const mods = resolver.order.filter((o): o is ModifierLayer => o.kind === 'modifier');

  // Tokens per modifier context, merged across that context's files.
  const ctxTokens = new Map<string, Map<string, Map<string, SourceToken>>>();
  for (const mod of mods) {
    const byCtx = new Map<string, Map<string, SourceToken>>();
    for (const [ctx, files] of Object.entries(mod.contexts)) {
      const merged = new Map<string, SourceToken>();
      for (const f of files) for (const [p, t] of readSourceTokens(root, f)) merged.set(p, t);
      byCtx.set(ctx, merged);
    }
    ctxTokens.set(mod.name, byCtx);
  }

  // Which modifier owns each token name.
  const owner = new Map<string, string>();
  for (const mod of mods) {
    const names = new Set([...ctxTokens.get(mod.name)!.values()].flatMap((m) => [...m.keys()]));
    for (const name of names) {
      const other = owner.get(name);
      if (other) {
        const file = rel(root, Object.values(mod.contexts)[0]!.at(-1)!);
        issues.push({ severity: 'error', file, field: name, expected: `a token owned by one axis, but both ${other} and ${mod.name} define it`, fix: `rename it, or define it only in the ${other} files` });
      } else owner.set(name, mod.name);
    }
  }

  for (const mod of mods) {
    const byCtx = ctxTokens.get(mod.name)!;
    const contexts = [...byCtx.keys()];
    const union = new Set([...byCtx.values()].flatMap((m) => [...m.keys()]));
    for (const name of [...union].sort()) {
      const have = contexts.filter((c) => byCtx.get(c)!.has(name));

      // Completeness.
      for (const ctx of contexts.filter((c) => !byCtx.get(c)!.has(name))) {
        const file = rel(root, mod.contexts[ctx]!.at(-1)!);
        issues.push({ severity: 'error', file, field: name, expected: `a value for ${mod.name} ${ctx}, because ${have.join(', ')} define${have.length === 1 ? 's' : ''} it`, fix: `add ${name} to ${file}, or remove it from every ${mod.name} context` });
      }
      const defs = have.map((c) => ({ ctx: c, token: byCtx.get(c)!.get(name)! }));
      const types = [...new Set(defs.map((d) => d.token.type ?? '(none)'))];
      if (types.length > 1) {
        const first = defs[0]!;
        const odd = defs.find((d) => (d.token.type ?? '(none)') !== (first.token.type ?? '(none)'))!;
        issues.push({ severity: 'error', file: odd.token.file, field: name, expected: `the same $type in every ${mod.name} context, but it is ${odd.token.type ?? 'missing'} here and ${first.token.type ?? 'missing'} in ${first.ctx}`, fix: 'use one $type for this token in every context' });
      }

      // Cross-axis rule.
      const values = new Set(defs.map((d) => JSON.stringify(d.token.value)));
      if (values.size < 2) continue;
      if (mod.name === THEME && types.length === 1 && types[0] === 'color') continue;
      for (const d of defs) {
        const axes = [...new Set(references(d.token.value).map((r) => owner.get(r)).filter((a): a is string => !!a && a !== mod.name))];
        if (axes.length === 0) continue;
        issues.push({
          severity: 'error',
          file: d.token.file,
          field: name,
          expected: `a value that does not reference the ${axes.join(' or ')} axis, because ${name} differs per ${mod.name} context (nested ${axes.join(' and ')} switching would not reach it in CSS)`,
          fix: `move the difference into the ${axes.join(' or ')} files (for example add a ${axes[0]} slot), so ${name} has the same value in every ${mod.name} context`,
        });
      }
    }
  }
  return issues;
}
