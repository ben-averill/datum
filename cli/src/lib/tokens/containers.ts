// Container steps (ADR 020): the widths at which a component that fills its parent changes, the tokens
// container.<step>. A container query cannot read a custom property, so the generator writes each step's
// value into the CSS; a step must therefore be the same in every brand, theme, and density.

import type { Issue } from '../issues.ts';
import type { TokenRecord } from './style-dictionary.ts';
import { dimension } from './css.ts';

export const CONTAINER_GROUP = 'container';

interface PermutationTokens {
  key: string;
  tokens: TokenRecord[];
}

const stepsIn = (tokens: TokenRecord[]) => tokens.filter((t) => t.path.startsWith(`${CONTAINER_GROUP}.`) && t.path.split('.').length === 2);

/** Each container step's CSS value, such as { sm: '20rem' }, from one permutation (all agree once validated). */
export function containerSteps(tokens: TokenRecord[]): Map<string, string> {
  return new Map(stepsIn(tokens).map((t) => [t.path.slice(CONTAINER_GROUP.length + 1), dimension(t.value)]));
}

/** A container step that is not a dimension, or that differs between permutations. */
export function checkContainers(permutations: PermutationTokens[]): Issue[] {
  const issues: Issue[] = [];
  const first = permutations[0];
  if (!first) return issues;
  for (const t of stepsIn(first.tokens)) {
    const field = t.path;
    if (t.type !== 'dimension') {
      issues.push({ severity: 'error', file: t.file, field, expected: `a dimension token, since ${CONTAINER_GROUP}.* are the widths container layers switch at (ADR 020), but it is ${t.type}`, fix: `give ${t.path} a dimension value, or move it out of ${CONTAINER_GROUP}` });
      continue;
    }
    const value = dimension(t.value);
    const other = permutations.find((p) => {
      const o = p.tokens.find((x) => x.path === t.path);
      return !o || dimension(o.value) !== value;
    });
    if (other) {
      const o = other.tokens.find((x) => x.path === t.path);
      issues.push({ severity: 'error', file: t.file, field, expected: `the same value in every brand, theme, and density, since container queries cannot read a custom property and the generator writes it into the CSS (ADR 020), but it is ${value} in ${first.key} and ${o ? dimension(o.value) : 'missing'} in ${other.key}`, fix: `define ${t.path} once in tokens/semantic/base.json, referencing primitives only` });
    }
  }
  return issues;
}
