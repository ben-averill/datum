// Adapter for the DTCG Resolver Module 2025.10, ported from the milestone 0 spike (ADR 001).
// Style Dictionary 5.8 cannot read resolver documents yet (style-dictionary issue #1590), so this turns
// a resolver document plus a choice of modifier contexts into the ordered list of source files that
// Style Dictionary merges. Replace it when Style Dictionary supports resolvers.
//
// Limits, by design (we author the resolver document ourselves):
// - sources are file references ({ "$ref": "brand/a.json" }); inline tokens are rejected
// - resolutionOrder items are pointers to a set or a modifier ("#/sets/<name>", "#/modifiers/<name>")
// - sibling keys next to "$ref" (overrides) are not supported

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import type { Issue } from '../issues.ts';

export const RESOLVER_PATH = 'tokens/resolver.json';
export const DTCG_VERSION = '2025.10';

export interface SetLayer {
  kind: 'set';
  name: string;
  files: string[];
}

export interface ModifierLayer {
  kind: 'modifier';
  name: string;
  default?: string;
  contexts: Record<string, string[]>;
}

export type Layer = SetLayer | ModifierLayer;

export interface Resolver {
  /** Repo-relative path of the resolver document. */
  file: string;
  /** Layers in resolution order. File paths are absolute. */
  order: Layer[];
}

export type Inputs = Record<string, string>;

interface ResolverDoc {
  version?: unknown;
  sets?: Record<string, { sources?: unknown }>;
  modifiers?: Record<string, { contexts?: Record<string, unknown>; default?: unknown }>;
  resolutionOrder?: unknown;
}

const isRef = (s: unknown): s is { $ref: string } => typeof (s as { $ref?: unknown })?.$ref === 'string';

/** Reads and checks the resolver document. Returns every problem found, never throws. */
export function loadResolver(root: string, rel = RESOLVER_PATH): { resolver?: Resolver; issues: Issue[] } {
  const issues: Issue[] = [];
  const err = (field: string, expected: string, fix: string, file = rel) => issues.push({ severity: 'error', file, field, expected, fix });
  const abs = join(root, rel);
  let doc: ResolverDoc;
  try {
    doc = JSON.parse(readFileSync(abs, 'utf8')) as ResolverDoc;
  } catch (e) {
    err('', 'valid JSON', `fix the syntax error: ${e instanceof Error ? e.message : String(e)}`);
    return { issues };
  }
  const base = dirname(abs);

  if (doc.version !== DTCG_VERSION) err('version', `"${DTCG_VERSION}"`, `set "version": "${DTCG_VERSION}"`);

  const toFiles = (sources: unknown, where: string): string[] => {
    if (!Array.isArray(sources) || sources.length === 0) {
      err(where, 'a non-empty array of file references', 'list at least one { "$ref": "<file>.json" }');
      return [];
    }
    return sources.flatMap((s, i) => {
      if (!isRef(s) || s.$ref.startsWith('#')) {
        err(`${where}[${i}]`, 'a file reference like { "$ref": "brand/a.json" }', 'move inline tokens into a file and reference it');
        return [];
      }
      if (Object.keys(s).length > 1) err(`${where}[${i}]`, 'only "$ref"', 'remove the sibling keys; put overrides in their own file');
      const file = resolve(base, s.$ref);
      if (!existsSync(file)) {
        err(`${where}[${i}]`, `an existing file (${relative(root, file).replaceAll('\\', '/')} is missing)`, 'create the file or fix the path');
        return [];
      }
      return [file];
    });
  };

  const sets = doc.sets ?? {};
  const modifiers = doc.modifiers ?? {};
  for (const [name, mod] of Object.entries(modifiers)) {
    const keys = Object.keys(mod.contexts ?? {});
    if (keys.length < 2) {
      err(`modifiers.${name}.contexts`, 'at least 2 contexts', keys.length ? 'use a set for a single context, or add a context' : 'add contexts');
    }
    if (mod.default !== undefined && !keys.includes(String(mod.default))) {
      err(`modifiers.${name}.default`, `one of ${keys.join(', ')}`, 'set default to an existing context');
    }
  }

  if (!Array.isArray(doc.resolutionOrder)) {
    err('resolutionOrder', 'an array of pointers to sets and modifiers', 'add "resolutionOrder": [{ "$ref": "#/sets/primitives" }, ...]');
    return { issues };
  }

  const order: Layer[] = [];
  const used = new Set<string>();
  doc.resolutionOrder.forEach((item, i) => {
    const m = /^#\/(sets|modifiers)\/(.+)$/.exec(isRef(item) ? item.$ref : '');
    if (!m) {
      err(`resolutionOrder[${i}]`, '{ "$ref": "#/sets/<name>" } or { "$ref": "#/modifiers/<name>" }', 'use a JSON pointer to a declared set or modifier');
      return;
    }
    const [, kind, name] = m as unknown as [string, 'sets' | 'modifiers', string];
    used.add(`${kind}/${name}`);
    if (kind === 'sets') {
      const set = sets[name];
      if (!set) return void err(`resolutionOrder[${i}]`, `a declared set "${name}"`, `declare sets.${name}, or fix the pointer`);
      order.push({ kind: 'set', name, files: toFiles(set.sources, `sets.${name}.sources`) });
      return;
    }
    const mod = modifiers[name];
    if (!mod) return void err(`resolutionOrder[${i}]`, `a declared modifier "${name}"`, `declare modifiers.${name}, or fix the pointer`);
    const contexts = Object.fromEntries(
      Object.entries(mod.contexts ?? {}).map(([ctx, src]) => [ctx, toFiles(src, `modifiers.${name}.contexts.${ctx}`)]),
    );
    order.push({ kind: 'modifier', name, default: mod.default === undefined ? undefined : String(mod.default), contexts });
  });
  for (const name of Object.keys(sets)) if (!used.has(`sets/${name}`)) err(`sets.${name}`, 'a set listed in resolutionOrder', `add { "$ref": "#/sets/${name}" } to resolutionOrder, or remove the set`);
  for (const name of Object.keys(modifiers)) if (!used.has(`modifiers/${name}`)) err(`modifiers.${name}`, 'a modifier listed in resolutionOrder', `add { "$ref": "#/modifiers/${name}" } to resolutionOrder, or remove the modifier`);

  return issues.length ? { issues } : { resolver: { file: rel, order }, issues };
}

export const modifiers = (r: Resolver): ModifierLayer[] => r.order.filter((o): o is ModifierLayer => o.kind === 'modifier');

export function defaults(r: Resolver): Inputs {
  return Object.fromEntries(modifiers(r).flatMap((m) => (m.default ? [[m.name, m.default]] : [])));
}

/** Every combination of modifier contexts: the product of the context counts. */
export function permutations(r: Resolver): Inputs[] {
  return modifiers(r).reduce<Inputs[]>((acc, mod) => acc.flatMap((p) => Object.keys(mod.contexts).map((c) => ({ ...p, [mod.name]: c }))), [{}]);
}

/** A stable name for a permutation, for example brand-a.theme-dark.density-compact. */
export function permutationKey(inputs: Inputs): string {
  return Object.entries(inputs).map(([k, v]) => `${k}-${v}`).join('.');
}

/** Ordered source files for one choice of contexts. Later files win, as the resolver module requires. */
export function sourcesFor(r: Resolver, inputs: Inputs): string[] {
  return r.order.flatMap((o) => {
    if (o.kind === 'set') return o.files;
    const chosen = inputs[o.name] ?? o.default;
    if (chosen === undefined) throw new Error(`no input for modifier "${o.name}", and it has no default`);
    const files = o.contexts[chosen];
    if (!files) throw new Error(`modifier "${o.name}" has no context "${chosen}"; expected one of ${Object.keys(o.contexts).join(', ')}`);
    return files;
  });
}

/** The layer (a set, or a modifier context) each source file belongs to, keyed by absolute path. */
export function layerOf(r: Resolver): Map<string, { kind: 'set' | 'modifier'; name: string; context?: string }> {
  const index = new Map<string, { kind: 'set' | 'modifier'; name: string; context?: string }>();
  for (const o of r.order) {
    if (o.kind === 'set') o.files.forEach((f) => index.set(f, { kind: 'set', name: o.name }));
    else for (const [context, files] of Object.entries(o.contexts)) files.forEach((f) => index.set(f, { kind: 'modifier', name: o.name, context }));
  }
  return index;
}
