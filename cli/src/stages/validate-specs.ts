// Stage validate-specs: checks every component spec in specs/ against schema/spec.schema.json.
// Each component has one folder holding <name>.spec.yaml, and the spec's name matches both. Its category
// is one listed in specs/categories.yaml (schema/categories.schema.json).
// Then each spec's accessibility and behavior contract hangs together (lib/accessibility.ts), and
// composition: a part that is another component gets props from its parent and no token bindings
// (lib/composition.ts). Last, cross-references (lib/references.ts): what layers and bindings name exists,
// in the spec and, given the resolved tokens, among the tokens a component may bind.

import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import { loadYaml } from '../lib/yaml.ts';
import type { LoadedYaml } from '../lib/yaml.ts';
import { validateAgainstSchema } from '../lib/schema.ts';
import type { Categories, Category, Spec } from '../lib/specs.ts';
import { CATEGORIES_FILE, CATEGORIES_SCHEMA, SPECS_DIR, SPEC_SCHEMA, specFile } from '../lib/specs.ts';
import { checkComposition } from '../lib/composition.ts';
import { checkAccessibility } from '../lib/accessibility.ts';
import { checkReferences } from '../lib/references.ts';
import { hasErrors } from '../lib/issues.ts';
import { tokenInfo } from '../lib/tokens/tiers.ts';
import type { TokenInfo } from '../lib/tokens/tiers.ts';
import type { TokenResult } from './validate-tokens.ts';

export interface SpecResult {
  specs: LoadedYaml<Spec>[];
  /** The categories in specs/categories.yaml, in order; undefined when the file is missing or invalid. */
  categories?: Category[];
  issues: Issue[];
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
export function tokensFor(root: string, result: TokenResult): Map<string, TokenInfo> | undefined {
  const first = result.permutations[0];
  return result.resolver && first && !hasErrors(result.issues) ? tokenInfo(root, result.resolver, first.tokens) : undefined;
}

/** With tokens, each binding's token is checked too: it exists, has the property's type, and may be bound. */
export function validateSpecs(root: string, tokens?: Map<string, TokenInfo>): SpecResult {
  const dir = join(root, SPECS_DIR);
  const result: SpecResult = { specs: [], issues: [] };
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
    result.issues.push(...checkReferences(loaded, tokens));
    result.specs.push(loaded);
  }
  if (folders.length && !existsSync(join(root, CATEGORIES_FILE))) {
    issue(CATEGORIES_FILE, '', `${CATEGORIES_FILE} to exist, listing the categories specs belong to`, 'add it (schema: schema/categories.schema.json)');
  }
  result.issues.push(...checkComposition(result.specs, folders));
  return result;
}
