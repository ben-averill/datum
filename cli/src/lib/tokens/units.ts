// CSS units for dimensions. Every px dimension is written in rem (16px to 1rem), so sizes follow the
// reader's font size setting: type, spacing, control sizes, and icons. A group or token marked
// "$extensions": { "org.datum.css": { "unit": "px" } } stays in px: borders, focus rings, radius, and
// later shadows and hairlines, which should stay crisp at any text size.
//
// A marked token that is a reference must reach tokens written in the same unit, so a border width
// cannot quietly point at a spacing step.

import type { Issue } from '../issues.ts';
import type { Resolver } from './resolver.ts';
import { CSS_KEY, readSourceTokens, references } from './axes.ts';
import type { SourceToken } from './axes.ts';

export type CssUnit = 'px' | 'rem';
export const DEFAULT_UNIT: CssUnit = 'rem';
const UNITS: CssUnit[] = ['px', 'rem'];

/** The unit each literal dimension is written in, and problems with the markers. */
export function cssUnits(root: string, resolver: Resolver): { unitOf: Map<string, CssUnit>; issues: Issue[] } {
  const issues: Issue[] = [];
  const files = [...new Set(resolver.order.flatMap((o) => (o.kind === 'set' ? o.files : Object.values(o.contexts).flat())))];
  const defs = new Map<string, SourceToken[]>();
  for (const f of files) for (const [p, t] of readSourceTokens(root, f)) defs.set(p, [...(defs.get(p) ?? []), t]);

  const declared = new Map<string, CssUnit>();
  for (const [path, list] of defs) {
    const marked = list.filter((t) => t.css !== undefined);
    if (!marked.length) continue;
    const bad = marked.find((t) => {
      const c = t.css as Record<string, unknown> | null;
      return !c || typeof c !== 'object' || Object.keys(c).some((k) => k !== 'unit') || !UNITS.includes(c.unit as CssUnit);
    });
    if (bad) {
      issues.push({ severity: 'error', file: bad.file, field: `${path}.$extensions.${CSS_KEY}`, expected: `{ "unit": "px" } or { "unit": "rem" }`, fix: 'use one of the two units, on the token or an enclosing group' });
      continue;
    }
    const nonDimension = marked.find((t) => t.type !== 'dimension');
    if (nonDimension) {
      issues.push({ severity: 'error', file: nonDimension.file, field: path, expected: `a dimension token, because ${CSS_KEY} sets a CSS unit, but it is ${nonDimension.type ?? 'untyped'}`, fix: `move the ${CSS_KEY} marker to a group of dimensions` });
      continue;
    }
    const units = [...new Set(list.map((t) => (t.css as { unit?: CssUnit } | undefined)?.unit ?? '(none)'))];
    if (units.length > 1) {
      const odd = list.find((t) => ((t.css as { unit?: CssUnit } | undefined)?.unit ?? '(none)') !== units[0])!;
      issues.push({ severity: 'error', file: odd.file, field: path, expected: `the same CSS unit in every file that defines ${path}, but it is ${units.join(' in one and ')} in another`, fix: `mark ${path} the same way in every context` });
      continue;
    }
    declared.set(path, (marked[0]!.css as { unit: CssUnit }).unit);
  }

  // The units a token's value ends up in: its own for a literal, its targets' for a reference.
  const memo = new Map<string, Set<CssUnit>>();
  const visiting = new Set<string>();
  const effective = (path: string): Set<CssUnit> => {
    const hit = memo.get(path);
    if (hit) return hit;
    const out = new Set<CssUnit>();
    if (visiting.has(path)) return out;
    visiting.add(path);
    for (const t of defs.get(path) ?? []) {
      if (t.type !== 'dimension') continue;
      const refs = typeof t.value === 'string' ? references(t.value) : [];
      if (refs.length) for (const r of refs) for (const u of effective(r)) out.add(u);
      else out.add(declared.get(path) ?? DEFAULT_UNIT);
    }
    visiting.delete(path);
    memo.set(path, out);
    return out;
  };

  const unitOf = new Map<string, CssUnit>();
  for (const [path, list] of defs) {
    if (list[0]!.type === 'dimension') unitOf.set(path, declared.get(path) ?? DEFAULT_UNIT);
    const unit = declared.get(path);
    if (!unit) continue;
    for (const t of list) {
      if (typeof t.value !== 'string') continue;
      for (const r of references(t.value)) {
        const other = [...effective(r)].filter((u) => u !== unit);
        if (other.length) {
          issues.push({
            severity: 'error',
            file: t.file,
            field: path,
            expected: `a reference to a ${unit} dimension, because ${CSS_KEY} marks ${path} ${unit}, but {${r}} is written in ${other.join(' and ')}`,
            fix: `reference a ${unit} token instead, or remove the ${CSS_KEY} marker from ${path} and its groups`,
          });
        }
      }
    }
  }
  return { unitOf, issues };
}
