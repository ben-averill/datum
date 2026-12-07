// Cross-references inside a spec, and from a spec to the tokens (m3-errors). The schema checks each
// field's shape; these check that what one field names exists elsewhere:
//
// - Layer keys: a variant names an enum or boolean prop and one of its values, sizes are values of the
//   size prop, and a state layer is a state the spec lists. A state a prop turns on is listed too.
// - Bindings: each part is in the anatomy, each {placeholder} an enum prop that always has a value, and
//   each token path, with every placeholder filled in, a token of the property's type in a tier
//   components may bind (semantic or shared, never primitives or brand slots).
// - Two variant props never set the same part property, so the order between them never matters.
// - A beta or stable spec carries usage guidance.

import type { Issue } from './issues.ts';
import type { LoadedYaml } from './yaml.ts';
import { pathToField } from './yaml.ts';
import type { Property, Spec } from './specs.ts';
import { PROPERTY_TYPES, aType, layersOf } from './specs.ts';
import type { TokenInfo } from './tokens/tiers.ts';
import { BINDABLE } from './tokens/tiers.ts';
import { closest } from './closest.ts';

const PLACEHOLDER = /\{([^{}]+)\}/g;
const list = (xs: string[]) => xs.join(', ') || 'none';

/** Checks one spec. Without tokens (no resolver, or the tokens fail), the token checks are skipped. */
export function checkReferences(y: LoadedYaml<Spec>, tokens?: Map<string, TokenInfo>): Issue[] {
  const s = y.data;
  const issues: Issue[] = [];
  const err = (path: Array<string | number>, expected: string, fix: string) =>
    issues.push({ severity: 'error', file: y.file, line: y.lineOf(path), field: pathToField(path), expected, fix });
  const props = s.props ?? {};
  const propNames = Object.keys(props);
  const states = s.states ?? [];
  const parts = Object.keys(s.anatomy);

  // A state a prop turns on is one the spec has.
  for (const [name, p] of Object.entries(props)) {
    if (p.state && !states.includes(p.state)) err(['props', name, 'state'], `${p.state} among the states, since ${name} turns it on`, `add ${p.state} to states`);
  }

  // Layer keys.
  for (const [prop, values] of Object.entries(s.tokens.variants ?? {})) {
    const p = props[prop];
    const at = ['tokens', 'variants', prop];
    if (prop === 'size') err(at, 'size bindings under tokens.sizes, the layer for values of the size prop', 'move tokens.variants.size to tokens.sizes');
    else if (!p) err(at, `a prop of ${s.name} (${list(propNames)})`, `declare ${prop} under props, or remove this variant`);
    else if (p.state) err(at, `a styling prop, but ${prop} turns on the ${p.state} state`, `bind under tokens.states.${p.state} instead`);
    else if (p.type === 'enum' || p.type === 'boolean') {
      const allowed = p.type === 'enum' ? p.values ?? [] : ['true', 'false'];
      for (const v of Object.keys(values)) {
        if (!allowed.includes(v)) err([...at, v], `a value of ${prop} (${list(allowed)})`, p.type === 'enum' ? `use one of those, or add ${v} to props.${prop}.values` : 'use true or false');
      }
    } else err(at, `an enum or boolean prop, but ${prop} is ${aType(p.type)}`, `bind a placeholder such as {${prop}} only for an enum, or remove this variant`);
  }
  const sizeKeys = Object.keys(s.tokens.sizes ?? {});
  if (sizeKeys.length) {
    const size = props.size;
    if (!size || size.type !== 'enum') err(['tokens', 'sizes'], 'a size prop, an enum whose values key tokens.sizes', 'add props.size with type enum and values such as [sm, md, lg]');
    else for (const v of sizeKeys) if (!size.values?.includes(v)) err(['tokens', 'sizes', v], `a value of size (${list(size.values ?? [])})`, `use one of those, or add ${v} to props.size.values`);
  }
  for (const st of Object.keys(s.tokens.states ?? {})) {
    if (!states.includes(st as (typeof states)[number])) err(['tokens', 'states', st], `a state listed in states (${list(states)})`, `add ${st} to states, or remove this layer`);
  }

  // Bindings, and which variant prop set each part property first.
  const setBy = new Map<string, string>();
  for (const { path, layer } of layersOf(s)) {
    // In a variant or size layer, a placeholder for that prop has one value: the layer's own.
    const fixed: Record<string, string> = path[1] === 'variants' ? { [path[2]!]: path[3]! } : path[1] === 'sizes' ? { size: path[2]! } : {};
    for (const [part, bindings] of Object.entries(layer)) {
      const a = s.anatomy[part];
      if (!a) {
        err([...path, part], `a part in the anatomy (${list(parts)})`, `add ${part} to anatomy, or bind one of those parts`);
        continue;
      }
      if (a.component) continue; // reported by the composition checks
      for (const [property, token] of Object.entries(bindings) as Array<[Property, string]>) {
        const at = [...path, part, property];
        if (path[1] === 'variants') {
          const key = `${part}.${property}`;
          const first = setBy.get(key);
          if (!first) setBy.set(key, path[2]!);
          else if (first !== path[2]) err(at, `one variant prop setting ${key}, but ${first} sets it too, so the result would depend on which applies last`, `set ${key} under only one of ${first} and ${path[2]}, or bind it once in tokens.base with placeholders for both`);
        }
        checkToken(at, property, token, fixed);
      }
    }
  }

  function checkToken(at: Array<string | number>, property: Property, token: string, fixed: Record<string, string>) {
    const names = [...token.matchAll(PLACEHOLDER)].map((m) => m[1]!);
    let ok = true;
    for (const name of new Set(names)) {
      const p = props[name];
      if (!p) err(at, `{${name}} to name a prop of ${s.name} (${list(propNames)})`, `declare ${name} under props, or fix the placeholder`);
      else if (p.type !== 'enum') err(at, `{${name}} to name an enum prop, whose values fill it in, but ${name} is ${aType(p.type)}`, `bind a token per value in tokens.variants.${name}, or make ${name} an enum`);
      else if (p.default === null) err(at, `{${name}} to name a prop that always has a value, but ${name} is optional (default: null)`, `give ${name} a default, or bind it per value in tokens.variants.${name}`);
      else continue;
      ok = false;
    }
    if (!ok || !tokens) return;

    // Every combination of placeholder values, as concrete token paths.
    let paths = [token];
    for (const name of new Set(names)) {
      const values = fixed[name] !== undefined ? [fixed[name]!] : props[name]!.values ?? [];
      paths = paths.flatMap((t) => values.map((v) => t.replaceAll(`{${name}}`, v)));
    }
    const want = PROPERTY_TYPES[property];
    const filled = names.length ? ` for every value of ${[...new Set(names)].filter((n) => fixed[n] === undefined).join(' and ') || 'its props'}` : '';
    const missing = paths.filter((t) => !tokens.has(t));
    if (missing.length) {
      const near = closest(missing[0]!, [...tokens].filter(([, i]) => i.type === want && BINDABLE.includes(i.tier)).map(([t]) => t));
      err(at, `${token} to name an existing token${filled}, but ${list(missing)} ${missing.length === 1 ? 'does' : 'do'} not exist`, `fix the path (nearest ${want} tokens: ${list(near)}), or add the token in tokens/`);
      return;
    }
    const outside = paths.find((t) => !BINDABLE.includes(tokens.get(t)!.tier));
    if (outside) {
      const tier = tokens.get(outside)!.tier;
      err(at, `a semantic or shared-tier token, but ${outside} is a ${tier === 'brand' ? 'brand slot' : 'primitive'}`, `bind the semantic token for this role instead; components never use palette, dimension, font, or brand tokens`);
      return;
    }
    const wrong = paths.find((t) => tokens.get(t)!.type !== want);
    if (wrong) err(at, `a ${want} token for ${property}, but ${wrong} is a ${tokens.get(wrong)!.type} token`, `bind a ${want} token to ${property}`);
  }

  // Usage guidance once others are meant to use the component.
  if (s.status !== 'draft') {
    for (const k of ['do', 'dont'] as const) {
      if (!s.usage?.[k]?.length) err(['usage'], `usage.${k}, since a ${s.status} spec is ready for others to use`, `add usage.${k} with at least one short item`);
    }
  }
  return issues;
}
