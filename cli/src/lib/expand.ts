// Expansion (m3-expand): a layered spec becomes a table of every combination, fully resolved. People and
// agents edit the short layered spec; validation, Figma, and docs read the table, so nobody has to apply
// the layers in their head.
//
// - Dimensions are the props the token layers depend on: enum props that key a variant, the size prop
//   when sizes are bound, every prop a placeholder names (in a token path or a prop passed to a child),
//   and boolean styling props that key a variant. String and number props never change a binding.
// - Each row is one value of every dimension in one state: rest, or one of the spec's states. When several
//   states apply at once, merge their rows per property in the fixed precedence (later wins).
// - A spec with container layers (ADR 020) has one more axis: the container step a row is at, from none
//   (narrower than the first step) up. A step's layer applies at that step and every wider one. A spec
//   without them has no container axis, so its table is unchanged.
// - Each part lists the token every bound property resolves to, with the layer that set it. A part that
//   binds no foreground takes the root part's (it sits inside the root), marked with where it came from.
// - A component part lists the component and the props it gets in that row, placeholders filled in.

import type { Bindings, Property, Spec, State } from './specs.ts';
import { STATES, layersOf } from './specs.ts';

export const TABLE_VERSION = 1;
const PLACEHOLDER = /\{([^{}]+)\}/g;

export interface ResolvedBinding {
  token: string;
  /** The layer that set it: base, variants.<prop>.<value>, sizes.<value>, containers.<step>, or states.<state>. */
  from: string;
  /** For a foreground a part does not bind itself: the part it takes it from. */
  inherited?: string;
}

export interface ResolvedPart {
  component?: string;
  /** The prop that turns the part on. */
  when?: string;
  /** Props passed to the component, with this row's values filled in. A placeholder for a runtime prop stays. */
  props?: Record<string, string | number | boolean>;
  bindings: Partial<Record<Property, ResolvedBinding>>;
}

export type RowState = 'rest' | State;

export interface ResolvedRow {
  props: Record<string, string>;
  /** The container step this row is at, for a spec with container layers: none, or a step it is at least as wide as. */
  container?: string;
  state: RowState;
  parts: Record<string, ResolvedPart>;
}

export interface ResolvedTable {
  version: typeof TABLE_VERSION;
  component: string;
  /** In precedence order: when several apply at once, a later state wins, property by property. */
  precedence: readonly State[];
  dimensions: Array<{ prop: string; values: string[] }>;
  /** For a spec with container layers: none, then each step from the narrowest up. */
  containers?: string[];
  states: RowState[];
  rows: ResolvedRow[];
}

/** The props the token layers depend on, in the order the spec declares them. */
export function dimensionsOf(spec: Spec): Array<{ prop: string; values: string[] }> {
  const used = new Set<string>(Object.keys(spec.tokens.variants ?? {}));
  if (Object.keys(spec.tokens.sizes ?? {}).length) used.add('size');
  for (const { layer } of layersOf(spec)) {
    for (const bindings of Object.values(layer)) for (const token of Object.values(bindings)) for (const m of String(token).matchAll(PLACEHOLDER)) used.add(m[1]!);
  }
  for (const part of Object.values(spec.anatomy)) {
    for (const v of Object.values(part.props ?? {})) if (typeof v === 'string') for (const m of v.matchAll(PLACEHOLDER)) used.add(m[1]!);
  }
  return Object.entries(spec.props ?? {}).flatMap(([prop, p]) => {
    if (!used.has(prop) || p.state) return [];
    if (p.type === 'enum') return [{ prop, values: p.values ?? [] }];
    if (p.type === 'boolean') return [{ prop, values: ['false', 'true'] }];
    return [];
  });
}

/** Every combination of a valid spec, resolved. Run only on a spec that passed validation. */
export function expandSpec(spec: Spec): ResolvedTable {
  const dimensions = dimensionsOf(spec);
  const states: RowState[] = ['rest', ...STATES.filter((s) => spec.states?.includes(s))];
  let combos: Array<Record<string, string>> = [{}];
  for (const { prop, values } of dimensions) combos = combos.flatMap((c) => values.map((v) => ({ ...c, [prop]: v })));
  const layers = layersOf(spec);
  const steps = Object.keys(spec.tokens.containers ?? {});
  const containers: Array<string | undefined> = steps.length ? ['none', ...steps] : [undefined];
  const partNames = Object.keys(spec.anatomy);
  const root = partNames[0]!;

  const rows: ResolvedRow[] = [];
  for (const props of combos) {
    const fill = (value: string) => value.replace(PLACEHOLDER, (whole, name: string) => props[name] ?? whole);
    for (const container of containers) {
    const reached = container === undefined ? -1 : containers.indexOf(container);
    for (const state of states) {
      const parts: Record<string, ResolvedPart> = {};
      for (const name of partNames) {
        const a = spec.anatomy[name]!;
        parts[name] = {
          ...(a.component ? { component: a.component } : {}),
          ...(a.when ? { when: a.when } : {}),
          ...(a.props ? { props: Object.fromEntries(Object.entries(a.props).map(([k, v]) => [k, typeof v === 'string' ? fill(v) : v])) } : {}),
          bindings: {},
        };
      }
      for (const { path, layer } of layers) {
        const kind = path[1]!;
        const applies =
          kind === 'base' ||
          (kind === 'variants' && props[path[2]!] === path[3]) ||
          (kind === 'sizes' && props.size === path[2]) ||
          (kind === 'containers' && containers.indexOf(path[2]!) <= reached) ||
          (kind === 'states' && state === path[2]);
        if (!applies) continue;
        const from = path.slice(1).join('.');
        for (const [name, bindings] of Object.entries(layer)) {
          for (const [property, token] of Object.entries(bindings as Bindings) as Array<[Property, string]>) {
            parts[name]!.bindings[property] = { token: fill(token), from };
          }
        }
      }
      // The root contains every other part, so a part with no foreground of its own takes the root's.
      const fg = parts[root]!.bindings.foreground;
      if (fg) {
        for (const name of partNames.slice(1)) {
          const b = parts[name]!.bindings;
          if (!b.foreground) b.foreground = { token: fg.token, from: fg.from, inherited: root };
        }
      }
      rows.push({ props, ...(container === undefined ? {} : { container }), state, parts });
    }
    }
  }
  return { version: TABLE_VERSION, component: spec.name, precedence: STATES, dimensions, ...(steps.length ? { containers: containers as string[] } : {}), states, rows };
}
