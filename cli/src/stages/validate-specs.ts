// Stage validate-specs: checks every component spec in specs/ against schema/spec.schema.json.
// Each component has one folder holding <name>.spec.yaml, and the spec's name matches both. Its category
// is one listed in specs/categories.yaml (schema/categories.schema.json).
// Then each spec's accessibility and behavior contract hangs together (lib/accessibility.ts), and
// composition: a part that is another component gets props from its parent and no token bindings
// (lib/composition.ts). Last, cross-references (lib/references.ts): what layers and bindings name exists,
// in the spec and, given the resolved tokens, among the tokens a component may bind; and, given the icon set,
// every glyph name a spec writes out (lib/glyphs.ts). Each spec that passes
// is expanded into its resolved table (lib/expand.ts), and with tokens, contrast is checked on every row.

import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import { loadYaml } from '../lib/yaml.ts';
import type { LoadedYaml } from '../lib/yaml.ts';
import { validateAgainstSchema } from '../lib/schema.ts';
import type { Categories, Category, Spec } from '../lib/specs.ts';
import { CATEGORIES_FILE, CATEGORIES_SCHEMA, SPECS_DIR, SPEC_SCHEMA, specFile } from '../lib/specs.ts';
import { checkComposition } from '../lib/composition.ts';
import { checkGlyphs } from '../lib/glyphs.ts';
import { checkAccessibility } from '../lib/accessibility.ts';
import { checkReferences } from '../lib/references.ts';
import { checkSpecDeprecations, deprecatedUses } from '../lib/deprecation.ts';
import { deprecatedTokens } from '../lib/tokens/deprecation.ts';
import { hasErrors } from '../lib/issues.ts';
import { tokenInfo } from '../lib/tokens/tiers.ts';
import type { TokenInfo } from '../lib/tokens/tiers.ts';
import { expandSpec } from '../lib/expand.ts';
import type { ResolvedTable } from '../lib/expand.ts';
import { checkTableContrast } from '../lib/spec-contrast.ts';
import { checkAdrs, readAdrs } from '../lib/adrs.ts';
import { containerSteps } from '../lib/tokens/containers.ts';
import type { Permutation, TokenResult } from './validate-tokens.ts';

export interface SpecResult {
  specs: LoadedYaml<Spec>[];
  /** The categories in specs/categories.yaml, in order; undefined when the file is missing or invalid. */
  categories?: Category[];
  /** The resolved table of each spec that passed its checks, by name. */
  tables: Map<string, ResolvedTable>;
  issues: Issue[];
}

/** The resolved tokens specs are checked against: each token's type and tier, and its value in every permutation. */
export interface SpecTokens {
  info: Map<string, TokenInfo>;
  permutations: Permutation[];
  /** Each container step's CSS width, such as sm: 20rem (ADR 020). */
  steps: Map<string, string>;
}

function loadCategories(root: string, issues: Issue[]): Category[] | undefined {
  if (!existsSync(join(root, CATEGORIES_FILE))) return undefined;
  const loaded = loadYaml<Categories>(join(root, CATEGORIES_FILE), CATEGORIES_FILE);
  const found = [...loaded.issues];
  if (!found.length) found.push(...validateAgainstSchema(root, CATEGORIES_SCHEMA, loaded));
  if (!found.length) {
    const ids = loaded.data.categories.map((c) => c.id);
    ids.forEach((id, i) => {
      if (ids.indexOf(id) !== i) found.push({ severity: 'error', file: CATEGORIES_FILE, line: loaded.lineOf(['categories', i, 'id']), field: `categories[${i}].id`, expected: `unique ids, but "${id}" repeats`, fix: `rename or remove one "${id}"` });
    });
  }
  issues.push(...found);
  return found.length ? undefined : loaded.data.categories;
}

/** The tokens specs may name, from a token validation that passed; undefined when there are none to check against. */
export function tokensFor(root: string, result: TokenResult): SpecTokens | undefined {
  const first = result.permutations[0];
  return result.resolver && first && !hasErrors(result.issues) ? { info: tokenInfo(root, result.resolver, first.tokens), permutations: result.permutations, steps: containerSteps(first.tokens) } : undefined;
}

/**
 * With tokens, each binding's token is checked too: it exists, has the property's type, and may be bound.
 * With glyphs (the names in icons/icons.yaml), each glyph name a spec writes out must be one of them.
 */
export function validateSpecs(root: string, tokens?: SpecTokens, glyphs?: string[]): SpecResult {
  const dir = join(root, SPECS_DIR);
  const result: SpecResult = { specs: [], tables: new Map(), issues: [] };
  if (!existsSync(dir)) return result;
  const issue = (file: string, field: string, expected: string, fix: string, line?: number) =>
    result.issues.push({ severity: 'error', file, line, field, expected, fix });

  result.categories = loadCategories(root, result.issues);
  const categoryIds = (result.categories ?? []).map((c) => c.id);

  const folders: string[] = [];
  for (const entry of readdirSync(dir).sort()) {
    const rel = `${SPECS_DIR}/${entry}`;
    if (!statSync(join(dir, entry)).isDirectory()) {
      if (rel !== CATEGORIES_FILE && /\.ya?ml$/.test(entry)) issue(rel, '', 'each spec in its own folder, specs/<name>/<name>.spec.yaml', `move it to ${SPECS_DIR}/${entry.replace(/(\.spec)?\.ya?ml$/, '')}/${entry.replace(/(\.spec)?\.ya?ml$/, '')}.spec.yaml`);
      continue;
    }
    folders.push(entry);
    const file = specFile(entry);
    if (!existsSync(join(root, file))) {
      issue(rel, '', `a spec file named ${entry}.spec.yaml in the folder`, `add ${file}, or rename the folder after the component`);
      continue;
    }
    const loaded = loadYaml<Spec>(join(root, file), file);
    result.issues.push(...loaded.issues);
    if (loaded.issues.length) continue;
    const schemaIssues = validateAgainstSchema(root, SPEC_SCHEMA, loaded);
    result.issues.push(...schemaIssues);
    if (schemaIssues.length) continue;
    if (loaded.data.name !== entry) {
      issue(file, 'name', `"${entry}", the name of the spec's folder`, `set name to ${entry}, or rename the folder and file to ${loaded.data.name}`, loaded.lineOf(['name']));
      continue;
    }
    // A broken categories file is reported once, above, rather than on every spec.
    if (result.categories && !categoryIds.includes(loaded.data.category)) {
      issue(file, 'category', `a category id from ${CATEGORIES_FILE} (${categoryIds.join(', ')})`, `use one of those, or add ${loaded.data.category} to ${CATEGORIES_FILE}`, loaded.lineOf(['category']));
    }
    result.issues.push(...checkAccessibility(loaded));
    result.issues.push(...checkReferences(loaded, tokens?.info, tokens?.steps));
    result.specs.push(loaded);
  }
  if (folders.length && !existsSync(join(root, CATEGORIES_FILE))) {
    issue(CATEGORIES_FILE, '', `${CATEGORIES_FILE} to exist, listing the categories specs belong to`, 'add it (schema: schema/categories.schema.json)');
  }
  result.issues.push(...checkComposition(result.specs, folders));
  // Deprecations (ADR 042): replacements, then a warning at each use of something deprecated.
  const byName = new Map(result.specs.map((l) => [l.data.name, l.data]));
  const tokenMarks = tokens?.permutations[0] ? deprecatedTokens(tokens.permutations[0].tokens) : new Map();
  for (const loaded of result.specs) result.issues.push(...checkSpecDeprecations(loaded, byName), ...deprecatedUses(loaded, byName, tokenMarks));
  if (glyphs) result.issues.push(...checkGlyphs(result.specs, glyphs));
  for (const loaded of result.specs) {
    if (result.issues.some((i) => i.file === loaded.file && i.severity === 'error')) continue;
    const table = expandSpec(loaded.data);
    result.tables.set(loaded.data.name, table);
    if (tokens) result.issues.push(...checkTableContrast(loaded, table, tokens.permutations));
  }
  // The components each ADR names are specs (ADR 033).
  result.issues.push(...checkAdrs(readAdrs(root), result.specs.map((s) => s.data.name)));
  return result;
}
