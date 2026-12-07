import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import type { ErrorObject } from 'ajv';
import type { Issue } from './issues.ts';
import { pointerToPath, pathToField } from './yaml.ts';
import type { LoadedYaml } from './yaml.ts';

function describe(e: ErrorObject): { field: Array<string | number>; expected: string; fix: string } | null {
  const path = pointerToPath(e.instancePath);
  const p = e.params as Record<string, unknown>;
  switch (e.keyword) {
    case 'required':
      return { field: [...path, String(p.missingProperty)], expected: `a "${p.missingProperty}" field`, fix: `add "${p.missingProperty}"` };
    case 'additionalProperties': {
      const allowed = Object.keys((e.parentSchema as { properties?: object })?.properties ?? {});
      return { field: [...path, String(p.additionalProperty)], expected: `only known fields (${allowed.join(', ')})`, fix: `remove or rename "${p.additionalProperty}"` };
    }
    case 'enum': {
      const values = (p.allowedValues as unknown[]).map((v) => JSON.stringify(v)).join(', ');
      return { field: path, expected: `one of ${values}`, fix: `use one of ${values}` };
    }
    case 'const':
      return { field: path, expected: JSON.stringify(p.allowedValue), fix: `set it to ${JSON.stringify(p.allowedValue)}` };
    case 'pattern': {
      const hint = (e.parentSchema as { description?: string })?.description;
      // Under propertyNames, the failing value is a key of the object at instancePath.
      const key = (e as ErrorObject & { propertyName?: string }).propertyName;
      if (key !== undefined) return { field: [...path, key], expected: `a name matching ${p.pattern}${hint ? ` (${hint})` : ''}`, fix: `rename "${key}"` };
      return { field: path, expected: `a value matching ${p.pattern}${hint ? ` (${hint})` : ''}`, fix: 'change the value to match the pattern' };
    }
    case 'type':
      return { field: path, expected: `a ${String(p.type).replaceAll(',', ' or ')}`, fix: `change the value to a ${String(p.type).replaceAll(',', ' or ')}` };
    case 'minimum':
      return { field: path, expected: `at least ${p.limit}`, fix: `raise it to ${p.limit} or more` };
    case 'minItems':
      return { field: path, expected: `at least ${p.limit} item(s)`, fix: 'add items' };
    case 'minLength':
      return { field: path, expected: 'a non-empty string', fix: 'fill in a value' };
    case 'dependentRequired':
      return { field: [...path, String(p.missingProperty)], expected: `"${p.missingProperty}" alongside "${p.property}"`, fix: `add "${p.missingProperty}", or remove "${p.property}"` };
    case 'propertyNames':
      return null; // reported by the failing name rule, below
    case 'minProperties':
      return { field: path, expected: `at least ${p.limit} entr${p.limit === 1 ? 'y' : 'ies'}`, fix: 'add an entry, or remove the empty field' };
    case 'uniqueItems':
      return { field: path, expected: 'no repeated items', fix: `remove the repeat at index ${p.j}` };
    case 'not':
      return { field: path, expected: (e.parentSchema as { description?: string })?.description ?? 'not this combination of fields', fix: 'remove the field it names' };
    case 'if':
      return null; // the failing "then" branch is reported on its own
    default:
      return { field: path, expected: e.message ?? e.keyword, fix: 'see the schema' };
  }
}

export function validateAgainstSchema<T>(root: string, schemaFile: string, loaded: LoadedYaml<T>): Issue[] {
  const schema = JSON.parse(readFileSync(join(root, 'schema', schemaFile), 'utf8'));
  // allowUnionTypes permits a type list such as ["string", "null"]. strictRequired is off because `required` inside if/then is the intended pattern for kind-specific fields.
  const ajv = new Ajv2020({ allErrors: true, verbose: true, strict: true, strictRequired: false, allowUnionTypes: true });
  const validate = ajv.compile(schema);
  if (validate(loaded.data)) return [];
  return (validate.errors ?? []).flatMap((e: ErrorObject) => {
    const d = describe(e);
    if (!d) return [];
    return [{ severity: 'error' as const, file: loaded.file, line: loaded.lineOf(d.field), field: pathToField(d.field), expected: d.expected, fix: d.fix }];
  });
}
