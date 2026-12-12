// Stage generate-navigation: the Storybook navigation data, from specs/categories.yaml and the specs.
// It writes from whatever is valid; ds validate reports the rest.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildNavigation } from '../../../generators/navigation/index.ts';
import type { SpecResult } from './validate-specs.ts';

export const NAVIGATION_DATA = 'storybook/.generated/navigation.json';

/** The file this stage writes. */
export function navigationFiles(specs: SpecResult): Map<string, string> {
  const data = buildNavigation(specs.categories ?? [], specs.specs.map((s) => s.data));
  return new Map([[NAVIGATION_DATA, JSON.stringify(data, null, 2) + '\n']]);
}

export function generateNavigation(root: string, specs: SpecResult): { written: string[] } {
  mkdirSync(join(root, 'storybook/.generated'), { recursive: true });
  const out = navigationFiles(specs);
  for (const [rel, content] of out) writeFileSync(join(root, rel), content);
  return { written: [...out.keys()] };
}
