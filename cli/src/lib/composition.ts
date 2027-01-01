// Composition: a part may be another component, and across that boundary the parent passes props
// and never binds the child's tokens. These checks need every spec loaded, so they run after each spec
// passes the schema on its own.

import type { Issue } from './issues.ts';
import type { LoadedYaml } from './yaml.ts';
import { pathToField } from './yaml.ts';
import type { Prop, Spec } from './specs.ts';
import { aType, layersOf, placeholderOf, specFile, textPropOf } from './specs.ts';

const describeProp = (p: Prop) => (p.type === 'enum' ? `an enum of ${p.values!.join(', ')}` : aType(p.type));
const optional = (p: Prop) => p.default === null;

/** Whether a literal fits a prop: a value of its type, and for an enum one of its values. */
function fits(value: string | number | boolean, p: Prop): boolean {
  if (p.type === 'enum') return typeof value === 'string' && p.values!.includes(value);
  // Whether a glyph name is in the icon set is checked in lib/glyphs.ts.
  if (p.type === 'icon') return typeof value === 'string';
  return typeof value === p.type;
}

/**
 * @param specs every spec that passed the schema
 * @param folders every component folder in specs/, valid or not, so a child that failed on its own
 *   is not reported again as missing
 */
export function checkComposition(specs: LoadedYaml<Spec>[], folders: string[]): Issue[] {
  const issues: Issue[] = [];
  const byName = new Map(specs.map((s) => [s.data.name, s.data]));

  for (const y of specs) {
    const s = y.data;
    const err = (path: Array<string | number>, expected: string, fix: string) =>
      issues.push({ severity: 'error', file: y.file, line: y.lineOf(path), field: pathToField(path), expected, fix });
    const props = s.props ?? {};
    const propList = Object.keys(props).join(', ') || 'none declared';

    for (const [i, [name, part]] of Object.entries(s.anatomy).entries()) {
      const at = ['anatomy', name];

      // The renderers draw the first part as the component itself (ADR 046).
      if (i === 0) {
        for (const key of ['when', 'component'] as const) {
          if (part[key] !== undefined) err([...at, key], `no ${key} on ${name}, because the first part is the root, which is always there and is this component`, `remove ${key}, or list the root part first`);
        }
      } else {
        const text = textPropOf(s, name);
        if (text && part.when === undefined && optional(props[text]!)) {
          err(at, `a when on ${name}, because it shows the ${text} prop, which may be unset`, `add when: ${text}, or make ${text} required`);
        } else if (text && optional(props[text]!) && ![text, props[text]!['required-with']].includes(part.when)) {
          const allowed = [text, props[text]!['required-with']].filter(Boolean).join(' or ');
          err([...at, 'when'], `${allowed}, since ${name} shows the ${text} prop, which may be unset while ${part.when} is on`, `set when: ${props[text]!['required-with'] ?? text}`);
        }
      }

      if (part.when !== undefined) {
        const p = props[part.when];
        if (!p) err([...at, 'when'], `a prop of ${s.name} (${propList})`, `declare a prop ${part.when}, or name an existing one`);
        else if (p.type !== 'boolean' && !optional(p)) {
          err([...at, 'when'], `a prop that can be off: a boolean, or one whose default is null, but ${part.when} defaults to ${JSON.stringify(p.default)}`, `set the default of ${part.when} to null, or turn the part on with a boolean prop`);
        }
      }

      if (part.component === undefined) continue;
      const childName = part.component;

      for (const { path, layer } of layersOf(s)) {
        if (layer[name]) {
          err([...path, name], `no bindings on ${name}, because it is the ${childName} component, which owns its own tokens`, `pass ${childName} a prop instead (anatomy.${name}.props), or remove these bindings`);
        }
      }

      if (childName === s.name) {
        err([...at, 'component'], 'another component, not this one', 'remove the component, or name a different spec');
        continue;
      }
      const child = byName.get(childName);
      if (!child) {
        if (!folders.includes(childName)) err([...at, 'component'], `a spec at ${specFile(childName)}`, `add that spec, or fix the name (specs: ${[...byName.keys()].join(', ') || 'none'})`);
        continue;
      }

      const childProps = child.props ?? {};
      const childList = Object.keys(childProps).join(', ') || 'none declared';
      for (const [cp, value] of Object.entries(part.props ?? {})) {
        const vAt = [...at, 'props', cp];
        const target = childProps[cp];
        if (!target) {
          err(vAt, `a prop of ${childName} (${childList})`, `remove ${cp}, or pass one of ${childName}'s props`);
          continue;
        }
        const from = placeholderOf(value);
        if (from === undefined) {
          if (!fits(value, target)) err(vAt, `${describeProp(target)}, the type of ${childName}.${cp}`, `pass a valid value, or {prop} to pass one of ${s.name}'s props`);
          continue;
        }
        const source = props[from];
        if (!source) {
          err(vAt, `{${from}} to name a prop of ${s.name} (${propList})`, `declare ${from} on ${s.name}, or pass an existing prop`);
          continue;
        }
        if (source.type !== target.type) {
          err(vAt, `${aType(target.type)} for ${childName}.${cp}, but ${s.name}.${from} is ${aType(source.type)}`, `pass ${aType(target.type)} prop`);
          continue;
        }
        const missing = (source.values ?? []).filter((v) => !target.values!.includes(v));
        if (source.type === 'enum' && missing.length) {
          err(vAt, `every value of ${s.name}.${from} to be a value of ${childName}.${cp} (${target.values!.join(', ')}), but ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} not`, `add ${missing.join(', ')} to ${childName}.${cp}, or pass a different prop`);
        }
        if (optional(source) && target.required && part.when !== from) {
          err(vAt, `the part to be present only when ${from} is set, since ${childName} requires ${cp} and ${from} defaults to null`, `add when: ${from} to anatomy.${name}`);
        }
      }
      for (const [cp, p] of Object.entries(childProps)) {
        if (p.required && !(cp in (part.props ?? {}))) err([...at], `${cp} passed to ${childName}, which requires it`, `add ${cp} under anatomy.${name}.props`);
      }
    }
  }

  // A component may not contain itself through other components.
  const uses = (n: string) => Object.values(byName.get(n)?.anatomy ?? {}).flatMap((p) => (p.component && p.component !== n ? [p.component] : []));
  const reported = new Set<string>();
  for (const y of specs) {
    const start = y.data.name;
    const stack: Array<{ name: string; path: string[] }> = [{ name: start, path: [start] }];
    while (stack.length) {
      const { name, path } = stack.pop()!;
      for (const next of uses(name)) {
        if (next === start) {
          const cycle = [...path, start];
          const key = [...cycle].slice(0, -1).sort().join(',');
          if (!reported.has(key)) {
            reported.add(key);
            issues.push({ severity: 'error', file: y.file, line: y.lineOf(['anatomy']), field: 'anatomy', expected: `no component containing itself, but ${cycle.join(' contains ')}`, fix: 'remove one of those component parts' });
          }
        } else if (!path.includes(next)) stack.push({ name: next, path: [...path, next] });
      }
    }
  }
  return issues;
}
