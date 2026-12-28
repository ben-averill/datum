// Stage validate-icons: icons/icons.yaml against schema/icons.schema.json, and every name a current Lucide
// glyph. An old Lucide name is reported with the name that replaced it; an unknown one with the closest names.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import { loadYaml } from '../lib/yaml.ts';
import { validateAgainstSchema } from '../lib/schema.ts';
import { ICONS_FILE, ICONS_SCHEMA, aliasOf, closestNames, lucide } from '../lib/icons.ts';
import type { IconSet } from '../lib/icons.ts';
import { checkIconDeprecations } from '../lib/deprecation.ts';
import type { Deprecation } from '../lib/tokens/deprecation.ts';

export interface IconResult {
  /** False when the project has no icons/icons.yaml, so there is nothing to build. */
  present: boolean;
  set?: IconSet;
  issues: Issue[];
}

/** The issue for a name that is not a current Lucide glyph, or none when it is one. */
export function glyphIssue(name: string, line?: number): Issue | undefined {
  if (name in lucide().nodes) return undefined;
  const field = `icons.${name}`;
  const alias = aliasOf(name);
  if (alias) return { severity: 'error', file: ICONS_FILE, line, field, expected: `a current Lucide name (${name} is an old name for ${alias})`, fix: `use ${alias}` };
  return { severity: 'error', file: ICONS_FILE, line, field, expected: `a glyph in Lucide ${lucide().version}`, fix: `use a Lucide name, such as ${closestNames(name).join(', ')} (all names: https://lucide.dev/icons)` };
}

/** The glyph names specs may use: those in a set that loaded, or none to check against. */
export const glyphsOf = (r: IconResult): string[] | undefined => (r.set ? Object.keys(r.set.icons) : undefined);
/** The deprecated glyphs, with their markers (ADR 042). */
export const deprecatedGlyphsOf = (r: IconResult): Map<string, Deprecation> =>
  new Map(Object.entries(r.set?.icons ?? {}).flatMap(([name, i]) => (i.deprecated ? [[name, i.deprecated] as const] : [])));

export function validateIcons(root: string): IconResult {
  if (!existsSync(join(root, ICONS_FILE))) return { present: false, issues: [] };
  const loaded = loadYaml<IconSet>(join(root, ICONS_FILE), ICONS_FILE);
  if (loaded.issues.length) return { present: true, issues: loaded.issues };
  const issues = validateAgainstSchema(root, ICONS_SCHEMA, loaded);
  if (issues.length) return { present: true, issues };
  for (const name of Object.keys(loaded.data.icons)) {
    const issue = glyphIssue(name, loaded.lineOf(['icons', name]));
    if (issue) issues.push(issue);
  }
  issues.push(...checkIconDeprecations(loaded.data, ICONS_FILE, loaded.lineOf));
  return { present: true, set: loaded.data, issues };
}
