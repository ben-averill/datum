// Stage validate-specs: checks every component spec in specs/ against schema/spec.schema.json.
// Each component has one folder holding <name>.spec.yaml, and the spec's name matches both.
// Then each spec's accessibility and behavior contract hangs together (lib/accessibility.ts), and
// composition: a part that is another component gets props from its parent and no token bindings
// (lib/composition.ts). Cross-reference checks on bindings (parts, props, tokens) arrive with m3-errors.

import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import { loadYaml } from '../lib/yaml.ts';
import type { LoadedYaml } from '../lib/yaml.ts';
import { validateAgainstSchema } from '../lib/schema.ts';
import type { Spec } from '../lib/specs.ts';
import { SPECS_DIR, SPEC_SCHEMA, specFile } from '../lib/specs.ts';
import { checkComposition } from '../lib/composition.ts';
import { checkAccessibility } from '../lib/accessibility.ts';

export interface SpecResult {
  specs: LoadedYaml<Spec>[];
  issues: Issue[];
}

export function validateSpecs(root: string): SpecResult {
  const dir = join(root, SPECS_DIR);
  const result: SpecResult = { specs: [], issues: [] };
  if (!existsSync(dir)) return result;
  const issue = (file: string, field: string, expected: string, fix: string, line?: number) =>
    result.issues.push({ severity: 'error', file, line, field, expected, fix });

  const folders: string[] = [];
  for (const entry of readdirSync(dir).sort()) {
    const rel = `${SPECS_DIR}/${entry}`;
    if (!statSync(join(dir, entry)).isDirectory()) {
      if (/\.ya?ml$/.test(entry)) issue(rel, '', 'each spec in its own folder, specs/<name>/<name>.spec.yaml', `move it to ${SPECS_DIR}/${entry.replace(/(\.spec)?\.ya?ml$/, '')}/${entry.replace(/(\.spec)?\.ya?ml$/, '')}.spec.yaml`);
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
    result.issues.push(...checkAccessibility(loaded));
    result.specs.push(loaded);
  }
  result.issues.push(...checkComposition(result.specs, folders));
  return result;
}
