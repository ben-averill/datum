// Contrast gate (proposal decision 3). A foreground color token declares the token it sits on and the
// minimum WCAG 2.2 contrast ratio, next to the token itself:
//
//   "$extensions": { "org.datum.contrast": { "against": "color.surface.default", "min": 4.5 } }
//
// Use 4.5 for text and 3 for icons, borders, and focus indicators. The check runs in every permutation,
// against sRGB, since that is what most screens show and what audits measure.

import Color from 'colorjs.io';
import type { Issue } from '../issues.ts';
import type { Inputs } from './resolver.ts';
import type { TokenRecord } from './style-dictionary.ts';

export const CONTRAST_KEY = 'org.datum.contrast';

export interface PermutationTokens {
  inputs: Inputs;
  tokens: TokenRecord[];
}

interface Declaration {
  against?: unknown;
  min?: unknown;
}

/** WCAG 2.2 contrast ratio between two CSS colors, after mapping both into sRGB. */
export function contrastRatio(a: string, b: string): number {
  const srgb = (c: string) => new Color(c).toGamut({ space: 'srgb' });
  return srgb(a).contrast(srgb(b), 'WCAG21');
}

// Describes the permutations that failed, for example "brand b, theme dark, any density".
function describe(failed: Inputs[], all: Inputs[]): string {
  const names = Object.keys(all[0] ?? {});
  return names
    .map((name) => {
      const every = [...new Set(all.map((p) => p[name]))];
      const seen = [...new Set(failed.map((p) => p[name]))];
      return seen.length === every.length ? `any ${name}` : `${name} ${seen.join(' or ')}`;
    })
    .join(', ');
}

export function checkContrast(perms: PermutationTokens[]): Issue[] {
  const issues: Issue[] = [];
  const shape = new Set<string>();
  const failures = new Map<string, { file: string; path: string; against: string; min: number; worst: number; failed: Inputs[] }>();

  for (const { inputs, tokens } of perms) {
    const byPath = new Map(tokens.map((t) => [t.path, t]));
    for (const t of tokens) {
      const decl = t.extensions?.[CONTRAST_KEY] as Declaration | undefined;
      if (!decl) continue;
      const id = `${t.file}|${t.path}`;
      const bad = (expected: string, fix: string) => {
        if (shape.has(id)) return;
        shape.add(id);
        issues.push({ severity: 'error', file: t.file, field: `${t.path}.$extensions.${CONTRAST_KEY}`, expected, fix });
      };
      if (t.type !== 'color') { bad('a contrast declaration on a color token only', 'remove it, or move it to the color token it describes'); continue; }
      if (typeof decl.against !== 'string' || typeof decl.min !== 'number' || decl.min < 1 || decl.min > 21) {
        bad('{ "against": "<token path>", "min": <ratio from 1 to 21> }', 'set against to the surface token and min to 4.5 for text or 3 for non-text');
        continue;
      }
      const surface = byPath.get(decl.against);
      if (!surface || surface.type !== 'color') { bad(`against to name an existing color token, but "${decl.against}" is not one`, 'fix the token path'); continue; }

      const ratio = contrastRatio(String(t.value), String(surface.value));
      if (ratio + 1e-9 >= decl.min) continue;
      const f = failures.get(id) ?? { file: t.file, path: t.path, against: decl.against, min: decl.min, worst: Infinity, failed: [] };
      f.worst = Math.min(f.worst, ratio);
      f.failed.push(inputs);
      failures.set(id, f);
    }
  }

  const all = perms.map((p) => p.inputs);
  for (const f of failures.values()) {
    issues.push({
      severity: 'error',
      file: f.file,
      field: f.path,
      expected: `contrast of at least ${f.min}:1 against ${f.against}, but it is ${f.worst.toFixed(2)}:1 in ${describe(f.failed, all)}`,
      fix: `point ${f.path} at a lighter or darker slot, or adjust the lightness curve in tokens/primitives/palette.scales.json`,
    });
  }
  return issues;
}
