// CSS output: one layered stylesheet that combines brand, theme, and density at runtime (ADR 001).
//
// - Set tokens go on :root. Each modifier context gets a [data-<axis>="<context>"] block; the default
//   context also applies on :root.
// - Theme colors fold light and dark into one light-dark() value, and [data-theme] sets color-scheme.
// - var() is substituted where a custom property is declared, so a token that depends on an axis,
//   directly or through other tokens, is re-declared on every element that sets any axis. Otherwise a
//   nested data-brand would not reach it (ADR 001, finding 3). Typography composites and icon sizes
//   are examples: they live in the semantic set but follow brand and density.
// - Values keep their references as var(), so the browser resolves them. Literal px dimensions are
//   written in rem (16px to 1rem), except tokens marked px (units.ts): borders, focus rings, radius.
// - A typography token becomes a font shorthand plus a separate letter-spacing property, which the
//   shorthand cannot carry.

import type { Issue } from '../issues.ts';
import type { ModifierLayer, Resolver } from './resolver.ts';
import { layerOf } from './resolver.ts';
import { references } from './axes.ts';
import type { TokenRecord } from './style-dictionary.ts';
import type { CssUnit } from './units.ts';
import { DEFAULT_UNIT, cssUnits } from './units.ts';
import { tokenDeprecation } from './deprecation.ts';

export const CSS_LAYER = 'datum.tokens';
const REM = 16;
const THEME = 'theme';

interface PermutationTokens {
  tokens: TokenRecord[];
}

type Decl = [name: string, value: string];

const REF = /^\{([^{}]+)\}$/;

/** "16px" or { value: 16, unit: "px" } as CSS: px written in rem, unless the token is marked px. */
export function dimension(v: unknown, as: CssUnit = DEFAULT_UNIT): string {
  const m = typeof v === 'string' ? /^(-?\d*\.?\d+)(px|rem)$/.exec(v) : null;
  const value = m ? Number(m[1]) : (v as { value: number }).value;
  const unit = m ? m[2] : (v as { unit: string }).unit;
  if (unit === 'rem') return `${value}rem`;
  if (unit !== 'px' || typeof value !== 'number') throw new Error(`cannot write ${JSON.stringify(v)} as a CSS dimension`);
  if (as === 'px') return `${value}px`;
  return `${Number((value / REM).toFixed(6))}rem`;
}

/** A font family list: names with spaces are quoted, generic families and single words are not. */
export function fontFamily(v: unknown): string {
  const list = Array.isArray(v) ? v : [v];
  return list.map((f) => (/^[a-z-]+$/i.test(String(f)) ? String(f) : `"${String(f).replaceAll('"', '\\"')}"`)).join(', ');
}

function literal(type: string, value: unknown, unit?: CssUnit): string {
  switch (type) {
    case 'dimension':
      return dimension(value, unit);
    case 'fontFamily':
      return fontFamily(value);
    case 'color':
    case 'number':
    case 'fontWeight':
      return String(value);
    default:
      if (typeof value === 'string' || typeof value === 'number') return String(value);
      throw new Error(`cannot write a ${type} value as CSS`);
  }
}

const TYPOGRAPHY_PART: Record<string, string> = { fontFamily: 'fontFamily', fontSize: 'dimension', fontWeight: 'fontWeight', letterSpacing: 'dimension', lineHeight: 'number' };

export function buildCss(root: string, resolver: Resolver, perms: PermutationTokens[]): { css: string; issues: Issue[] } {
  const issues: Issue[] = [];
  const { unitOf } = cssUnits(root, resolver);
  const byFile = new Map([...layerOf(resolver)].map(([abs, l]) => [abs.slice(root.length + 1).replaceAll('\\', '/'), l]));

  // Every token, once, with its layer and the per-context authored values for modifier tokens.
  const name = new Map<string, string>();
  const tokenOf = new Map<string, TokenRecord>();
  const layerKeyOf = new Map<string, string>();
  const perContext = new Map<string, Map<string, TokenRecord>>(); // "axis:context" -> path -> token
  for (const p of perms) {
    for (const t of p.tokens) {
      name.set(t.path, t.name);
      const layer = byFile.get(t.file);
      if (!layer) throw new Error(`${t.file} is not listed in ${resolver.file}`);
      if (!tokenOf.has(t.path)) tokenOf.set(t.path, t);
      layerKeyOf.set(t.path, layer.kind === 'set' ? `set:${layer.name}` : `mod:${layer.name}`);
      if (layer.kind === 'modifier') {
        const k = `${layer.name}:${layer.context}`;
        const m = perContext.get(k) ?? (perContext.set(k, new Map()), perContext.get(k)!);
        if (!m.has(t.path)) m.set(t.path, t);
      }
    }
  }

  // The modifier axes a token depends on, directly or through the tokens it references.
  // References cannot form a cycle once Style Dictionary has resolved them; visiting guards anyway.
  const axesMemo = new Map<string, Set<string>>();
  const visiting = new Set<string>();
  const axesOf = (path: string): Set<string> => {
    const memo = axesMemo.get(path);
    if (memo) return memo;
    if (visiting.has(path)) return new Set();
    visiting.add(path);
    const out = new Set<string>();
    const key = layerKeyOf.get(path);
    const axis = key?.startsWith('mod:') ? key.slice(4) : undefined;
    if (axis) out.add(axis);
    const originals = axis
      ? [...perContext].filter(([k]) => k.startsWith(`${axis}:`)).map(([, m]) => m.get(path)?.original)
      : [tokenOf.get(path)?.original];
    for (const r of originals.flatMap((o) => references(o))) for (const a of axesOf(r)) out.add(a);
    visiting.delete(path);
    axesMemo.set(path, out);
    return out;
  };
  const refAxes = (original: unknown): Set<string> => new Set(references(original).flatMap((r) => [...axesOf(r)]));

  const ref = (r: string) => {
    const n = name.get(r);
    if (!n) throw new Error(`{${r}} is not a token`);
    return `var(--${n})`;
  };
  const part = (type: string, original: unknown, value: unknown, unit?: CssUnit) => {
    const m = typeof original === 'string' ? REF.exec(original) : null;
    return m ? ref(m[1]!) : literal(type, value, unit);
  };
  const decls = (t: TokenRecord, original = t.original, value = t.value): Decl[] => {
    if (t.type === 'typography' && original && typeof original === 'object') {
      const o = original as Record<string, unknown>;
      const v = value as Record<string, unknown>;
      const p = (k: string) => part(TYPOGRAPHY_PART[k]!, o[k], v[k]);
      return [
        [t.name, `${p('fontWeight')} ${p('fontSize')}/${p('lineHeight')} ${p('fontFamily')}`],
        [`${t.name}-letter-spacing`, p('letterSpacing')],
      ];
    }
    const m = typeof original === 'string' ? REF.exec(original) : null;
    if (t.type === 'typography' && m) return [[t.name, ref(m[1]!)], [`${t.name}-letter-spacing`, `var(--${name.get(m[1]!)}-letter-spacing)`]];
    return [[t.name, part(t.type, original, value, unitOf.get(t.path))]];
  };
  const safe = (t: TokenRecord, run: () => Decl[]): Decl[] => {
    try {
      return run();
    } catch (e) {
      issues.push({ severity: 'error', file: t.file, field: t.path, expected: 'a value the CSS build can write', fix: e instanceof Error ? e.message : String(e) });
      return [];
    }
  };

  const blocks: string[] = [];
  const redeclare: Decl[] = [];
  const block = (comment: string, selector: string, lines: string[]) => {
    if (lines.length) blocks.push(`  /* ${comment} */\n  ${selector} {\n${lines.map((l) => `    ${l}`).join('\n')}\n  }`);
  };
  // A deprecated token keeps its variable, with a comment naming the replacement (ADR 042); CSS has no marker of its own.
  const deprecatedNote = new Map([...tokenOf.values()].flatMap((t) => {
    const d = tokenDeprecation(t);
    return d ? [[t.name, ` /* deprecated: ${d.replacement && name.get(d.replacement) ? `use --${name.get(d.replacement)}` : d.reason} */`] as const] : [];
  }));
  const line = ([n, v]: Decl) => `--${n}: ${v};${deprecatedNote.get(n) ?? ''}`;

  for (const layer of resolver.order) {
    if (layer.kind === 'set') {
      const own: Decl[] = [];
      for (const t of tokenOf.values()) {
        if (layerKeyOf.get(t.path) !== `set:${layer.name}`) continue;
        const d = safe(t, () => decls(t));
        (refAxes(t.original).size ? redeclare : own).push(...d);
      }
      block(`set: ${layer.name}`, ':root', own.map(line));
      continue;
    }
    modifierBlocks(layer);
  }

  function modifierBlocks(layer: ModifierLayer): void {
    const contexts = Object.keys(layer.contexts);
    const maps = contexts.map((c) => perContext.get(`${layer.name}:${c}`) ?? new Map<string, TokenRecord>());
    const lines = new Map<string, string[]>(contexts.map((c) => [c, []]));
    const folded: Decl[] = [];
    const foldsTheme = layer.name === THEME && contexts.length === 2 && contexts.includes('light') && contexts.includes('dark');
    for (const path of maps[0]!.keys()) {
      const defs = maps.map((m) => m.get(path)!);
      const first = defs[0]!;
      const same = defs.every((d) => JSON.stringify(d.original) === JSON.stringify(first.original));
      const axes = new Set(defs.flatMap((d) => [...refAxes(d.original)]));
      axes.delete(layer.name);
      if (same && axes.size) {
        redeclare.push(...safe(first, () => decls(first)));
        continue;
      }
      if (foldsTheme && defs.every((d) => d.type === 'color')) {
        const light = defs[contexts.indexOf('light')]!;
        const dark = defs[contexts.indexOf('dark')]!;
        const d = safe(first, () => {
          const [[n, l]] = decls(light) as [Decl];
          const [[, k]] = decls(dark) as [Decl];
          return [[n, l === k ? l : `light-dark(${l}, ${k})`]];
        });
        (axes.size ? redeclare : folded).push(...d);
        continue;
      }
      if (axes.size) {
        issues.push({
          severity: 'error',
          file: first.file,
          field: path,
          expected: `a value that does not depend on the ${[...axes].join(' or ')} axis, because ${path} differs per ${layer.name} context`,
          fix: `move the difference into the ${[...axes].join(' or ')} files, so ${path} has the same value in every ${layer.name} context`,
        });
        continue;
      }
      defs.forEach((d, i) => lines.get(contexts[i]!)!.push(...safe(d, () => decls(d)).map(line)));
    }
    if (folded.length) block(`${layer.name}: colors, light and dark in one value`, ':root', folded.map(line));
    for (const c of contexts) {
      const selector = c === layer.default ? `:root, [data-${layer.name}="${c}"]` : `[data-${layer.name}="${c}"]`;
      const scheme = foldsTheme ? [`color-scheme: ${c};`] : [];
      block(`${layer.name}: ${c}${c === layer.default ? ' (default)' : ''}`, selector, [...scheme, ...lines.get(c)!]);
    }
  }

  const anyAxis = [':root', ...resolver.order.filter((o) => o.kind === 'modifier').map((o) => `[data-${o.name}]`)].join(', ');
  block('tokens that depend on an axis, re-declared wherever an axis is set', anyAxis, redeclare.map(line));

  const css = `/* Generated by ds build from tokens/. Do not edit: change the token source and run ds build. */\n@layer ${CSS_LAYER} {\n${blocks.join('\n\n')}\n}\n`;
  return { css, issues };
}
