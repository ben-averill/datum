// Stage generate-navigation: the Storybook navigation data, from specs/categories.yaml and the specs.
// It writes from whatever is valid; ds validate reports the rest.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildNavigation } from '../../../generators/navigation/index.ts';
import type { SpecResult } from './validate-specs.ts';

export const NAVIGATION_DATA = 'storybook/.generated/navigation.json';

export function generateNavigation(root: string, specs: SpecResult): { written: string[] } {
  const data = buildNavigation(specs.categories ?? [], specs.specs.map((s) => s.data));
  mkdirSync(join(root, 'storybook/.generated'), { recursive: true });
  writeFileSync(join(root, NAVIGATION_DATA), JSON.stringify(data, null, 2) + '\n');
  return { written: [NAVIGATION_DATA] };
}
