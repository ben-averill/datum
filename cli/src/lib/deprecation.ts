// Deprecated components, props, enum values, and glyphs (ADR 042), and the checks on them. Tokens are in
// lib/tokens/deprecation.ts. A replacement must exist and not be deprecated itself. In this repository, a spec
// that binds a deprecated token, places a deprecated component, or passes a deprecated prop or value builds with
// a warning at each use, naming the replacement: the brief's build warnings.

import type { Issue } from './issues.ts';
import type { LoadedYaml } from './yaml.ts';
import { pathToField } from './yaml.ts';
import type { Spec } from './specs.ts';
import { layersOf, placeholderOf } from './specs.ts';
import type { Deprecation } from './tokens/deprecation.ts';
import type { IconSet } from './icons.ts';

export type DeprecatedKind = 'component' | 'prop' | 'value' | 'token' | 'icon';

export interface DeprecatedItem {
  kind: DeprecatedKind;
  /** The component, token path, or glyph. */
  name: string;
  prop?: string;
  value?: string;
  deprecation: Deprecation;
}

/** Every deprecation a spec declares: the component, its props, and its enum values. */
export function specDeprecations(spec: Spec): DeprecatedItem[] {
  const out: DeprecatedItem[] = [];
  if (spec.deprecated) out.push({ kind: 'component', name: spec.name, deprecation: spec.deprecated });
  for (const [prop, p] of Object.entries(spec.props ?? {})) {
    if (p.deprecated) out.push({ kind: 'prop', name: spec.name, prop, deprecation: p.deprecated });
    for (const [value, d] of Object.entries(p['deprecated-values'] ?? {})) out.push({ kind: 'value', name: spec.name, prop, value, deprecation: d });
  }
  return out;
}

/** The glyphs the icon set deprecates. */
export function iconDeprecations(set: IconSet): DeprecatedItem[] {
  return Object.entries(set.icons).flatMap(([name, e]) => (e.deprecated ? [{ kind: 'icon' as const, name, deprecation: e.deprecated }] : []));
}

/** How a deprecated item is written in a message: Button, Button's size prop, size="xl" on Button. */
export function describe(item: Pick<DeprecatedItem, 'kind' | 'name' | 'prop' | 'value'>): string {
  if (item.kind === 'prop') return `${item.name}'s ${item.prop} prop`;
  if (item.kind === 'value') return `${item.prop}="${item.value}" on ${item.name}`;
  return item.name;
}

/** Within one spec: each replacement exists and is live; a deprecated prop is optional; a deprecated value is never the default. */
export function checkSpecDeprecations(y: LoadedYaml<Spec>, specs: Map<string, Spec>): Issue[] {
  const s = y.data;
  const issues: Issue[] = [];
  const err = (path: Array<string | number>, expected: string, fix: string) =>
    issues.push({ severity: 'error', file: y.file, line: y.lineOf(path), field: pathToField(path), expected, fix });
  const props = s.props ?? {};
  if (s.deprecated?.replacement) {
    const r = specs.get(s.deprecated.replacement);
    if (!r || r.name === s.name) err(['deprecated', 'replacement'], `another component's spec, but there is no spec named ${s.deprecated.replacement}`, 'name the component to use instead, or remove the replacement');
    else if (r.deprecated) err(['deprecated', 'replacement'], `a component that is not deprecated itself, but ${r.name} is`, `name what replaces ${r.name}`);
  }
  for (const [name, p] of Object.entries(props)) {
    if (p.deprecated) {
      if (p.required) err(['props', name, 'deprecated'], 'an optional prop, since every use must set a required one', `make ${name} optional with a default first, or deprecate the component`);
      const r = p.deprecated.replacement;
      if (r && (!props[r] || r === name)) err(['props', name, 'deprecated', 'replacement'], `another prop of ${s.name}, but it has no prop ${r}`, 'name the prop to use instead, or remove the replacement');
      else if (r && props[r]!.deprecated) err(['props', name, 'deprecated', 'replacement'], `a prop that is not deprecated itself, but ${r} is`, `name what replaces ${r}`);
    }
    const values = p.values ?? [];
    for (const [value, d] of Object.entries(p['deprecated-values'] ?? {})) {
      const at = ['props', name, 'deprecated-values', value];
      if (!values.includes(value)) { err(at, `one of ${name}'s values (${values.join(', ')})`, `deprecate one of those, or add ${value} to values`); continue; }
      if (p.default === value) err(at, `a value other than the default, since every use that leaves ${name} unset gets ${value}`, 'change the default first: that is a breaking change of its own');
      const r = d.replacement;
      if (r && (!values.includes(r) || r === value)) err([...at, 'replacement'], `another of ${name}'s values (${values.join(', ')})`, 'name the value to use instead, or remove the replacement');
      else if (r && p['deprecated-values']?.[r]) err([...at, 'replacement'], `a value that is not deprecated itself, but ${r} is`, `name what replaces ${r}`);
    }
  }
  return issues;
}

/** Each icon's replacement is a live glyph in the set. */
export function checkIconDeprecations(set: IconSet, file: string, lineOf: (path: Array<string | number>) => number | undefined): Issue[] {
  const issues: Issue[] = [];
  for (const [name, e] of Object.entries(set.icons)) {
    const r = e.deprecated?.replacement;
    if (!r) continue;
    const path = ['icons', name, 'deprecated', 'replacement'];
    const bad = !set.icons[r] || r === name ? `another glyph in the set, but there is no ${r}` : set.icons[r]!.deprecated ? `a glyph that is not deprecated itself, but ${r} is` : undefined;
    if (bad) issues.push({ severity: 'error', file, line: lineOf(path), field: pathToField(path), expected: bad, fix: 'name a glyph from the set, adding it with npm run ds -- icon add if needed, or remove the replacement' });
  }
  return issues;
}

const instead = (d: Deprecation, what: (r: string) => string) => (d.replacement ? `use ${what(d.replacement)} instead` : 'stop using it');

/** Warnings at each use in a spec of something deprecated: a token it binds, a component it places, a prop or value it passes. */
export function deprecatedUses(y: LoadedYaml<Spec>, specs: Map<string, Spec>, tokens: Map<string, Deprecation>): Issue[] {
  const s = y.data;
  const issues: Issue[] = [];
  const warn = (path: Array<string | number>, expected: string, fix: string) =>
    issues.push({ severity: 'warning', file: y.file, line: y.lineOf(path), field: pathToField(path), expected, fix });
  // A binding with placeholders matches every token its values could fill in.
  for (const { path, layer } of layersOf(s)) {
    for (const [part, bindings] of Object.entries(layer)) {
      for (const [property, binding] of Object.entries(bindings)) {
        if (!binding) continue;
        const pattern = new RegExp(`^${binding.split(/\{[^{}]+\}/).map((piece) => piece.replaceAll('.', '\\.')).join('[a-z0-9-]+')}$`);
        for (const [token, d] of tokens) {
          if (pattern.test(token)) warn([...path, part, property], `a live token, but ${token} is deprecated: ${d.reason}`, instead(d, (r) => r));
        }
      }
    }
  }
  for (const [partName, part] of Object.entries(s.anatomy)) {
    const child = part.component ? specs.get(part.component) : undefined;
    if (!child) continue;
    if (child.deprecated) warn(['anatomy', partName, 'component'], `a live component, but ${child.name} is deprecated: ${child.deprecated.reason}`, instead(child.deprecated, (r) => r));
    for (const [prop, value] of Object.entries(part.props ?? {})) {
      const p = child.props?.[prop];
      if (!p) continue;
      if (p.deprecated) warn(['anatomy', partName, 'props', prop], `a live prop, but ${describe({ kind: 'prop', name: child.name, prop })} is deprecated: ${p.deprecated.reason}`, instead(p.deprecated, (r) => r));
      const d = typeof value === 'string' && !placeholderOf(value) ? p['deprecated-values']?.[value] : undefined;
      if (d) warn(['anatomy', partName, 'props', prop], `a live value, but ${describe({ kind: 'value', name: child.name, prop, value: String(value) })} is deprecated: ${d.reason}`, instead(d, (r) => `${prop}="${r}"`));
    }
  }
  return issues;
}
