// Stage generate-stories: writes stories/, the Storybook stories, from the specs that have a React component
// (ADR 021). Committed like the packages, so a pull request shows what a spec change does to its stories, and
// ds generate --check fails on drift.

import type { Issue } from '../lib/issues.ts';
import type { Category, Spec } from '../lib/specs.ts';
import { checkPackage, writePackage } from '../lib/outputs.ts';
import { buildNavigation } from '../../../generators/navigation/index.ts';
import { generateStories, STORIES_DIR } from '../../../generators/stories/index.ts';

const COMMAND = 'npm run generate';

/**
 * The files of stories/ keyed by their path from the repo root.
 * @param specs the valid specs that have a React component
 * @param categories specs/categories.yaml, for each story's title
 * @param containers each container step's CSS width
 */
export function buildStories(specs: Spec[], categories: Category[], containers: Map<string, string>): Map<string, string> {
  const titles = new Map(buildNavigation(categories, specs).categories.flatMap((c) => c.components.map((s) => [s.name, s.storyTitle] as const)));
  return generateStories(specs, { titles, containers });
}

/** Only one component's story, for ds generate <component>. */
export const storyOf = (files: Map<string, string>, component: string) => new Map([...files].filter(([path]) => path === `${STORIES_DIR}/${component}.stories.tsx`));

export const writeStories = (root: string, files: Map<string, string>): string[] => writePackage(root, STORIES_DIR, files);
export const checkStories = (root: string, files: Map<string, string>): Issue[] => checkPackage(root, STORIES_DIR, files, 'the specs and generators/stories/', COMMAND);
