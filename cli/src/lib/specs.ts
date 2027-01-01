// Component specs: the YAML source in specs/<name>/<name>.spec.yaml, shaped by schema/spec.schema.json.
// These types mirror the schema; the schema is the authority.

import type { Deprecation } from './tokens/deprecation.ts';

export const SPECS_DIR = 'specs';
export const SPEC_SCHEMA = 'spec.schema.json';
export const specFile = (name: string) => `${SPECS_DIR}/${name}/${name}.spec.yaml`;
export const CATEGORIES_FILE = `${SPECS_DIR}/categories.yaml`;
export const CATEGORIES_SCHEMA = 'categories.schema.json';

export interface Category {
  id: string;
  title: string;
  description: string;
}
export interface Categories {
  version: 1;
  categories: Category[];
}

/** States in precedence order: when several apply at once, a later one wins. */
export const STATES = ['hover', 'pressed', 'focus-visible', 'invalid', 'loading', 'disabled'] as const;
export type State = (typeof STATES)[number];

export type Property =
  | 'background' | 'foreground' | 'border-color' | 'border-width' | 'radius' | 'height' | 'min-width' | 'min-height' | 'size' | 'stroke-width'
  | 'padding-inline' | 'padding-block' | 'gap' | 'typography' | 'focus-ring-color' | 'focus-ring-width' | 'focus-ring-offset';

/** The DTCG token type each binding property takes. */
export const PROPERTY_TYPES: Record<Property, 'color' | 'dimension' | 'typography'> = {
  background: 'color', foreground: 'color', 'border-color': 'color', 'focus-ring-color': 'color',
  'border-width': 'dimension', radius: 'dimension', height: 'dimension', 'min-width': 'dimension', 'min-height': 'dimension', size: 'dimension', 'stroke-width': 'dimension',
  'padding-inline': 'dimension', 'padding-block': 'dimension', gap: 'dimension', 'focus-ring-width': 'dimension', 'focus-ring-offset': 'dimension',
  typography: 'typography',
};

/** Token paths per property of one part, such as { background: 'color.action.{emphasis}.background' }. */
export type Bindings = Partial<Record<Property, string>>;
/** Bindings keyed by anatomy part. */
export type Layer = Record<string, Bindings>;

export interface Part {
  description: string;
  /** The spec name of another component this part is. */
  component?: string;
  /** Props passed to that component: literals, or {prop} for one of the parent's props. */
  props?: Record<string, string | number | boolean>;
  /** A parent prop that turns the part on. */
  when?: string;
}

/** {size} names the prop size; anything else is a literal. */
export const placeholderOf = (value: unknown): string | undefined =>
  typeof value === 'string' ? /^\{([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\}$/.exec(value)?.[1] : undefined;

/** The string prop a text part shows: the one with the part's name. A part that is a component shows none. */
export const textPropOf = (spec: Spec, part: string): string | undefined =>
  !spec.anatomy[part]?.component && spec.props?.[part]?.type === 'string' ? part : undefined;

/** The state that turns a part on, such as loading for a spinner, when a state does rather than a prop being set. */
export const stateOf = (spec: Spec, part: string): State | undefined => {
  const when = spec.anatomy[part]?.when;
  return when === undefined ? undefined : spec.props?.[when]?.state;
};

/** Whether a part sits over the others, which keep their space but are hidden: a component shown while loading. */
export const isOverlay = (spec: Spec, part: string): boolean => !!spec.anatomy[part]?.component && stateOf(spec, part) === 'loading';

/** Every token layer of a spec, each with its path in the file, in resolution order. */
export function layersOf(spec: Spec): Array<{ path: Array<string>; layer: Layer }> {
  const t = spec.tokens;
  return [
    { path: ['tokens', 'base'], layer: t.base },
    ...Object.entries(t.variants ?? {}).flatMap(([prop, values]) => Object.entries(values).map(([v, layer]) => ({ path: ['tokens', 'variants', prop, v], layer }))),
    ...Object.entries(t.sizes ?? {}).map(([v, layer]) => ({ path: ['tokens', 'sizes', v], layer })),
    ...Object.entries(t.containers ?? {}).map(([step, layer]) => ({ path: ['tokens', 'containers', step], layer })),
    ...Object.entries(t.states ?? {}).map(([s, layer]) => ({ path: ['tokens', 'states', s], layer: layer as Layer })),
  ];
}

/** A prop type with its article, for messages: an enum, a string. */
export const aType = (type: string) => (/^[aeiou]/.test(type) ? `an ${type}` : `a ${type}`);

export interface Prop {
  /** icon: the name of a glyph in icons/icons.yaml, checked against the icon set. */
  type: 'enum' | 'boolean' | 'string' | 'number' | 'icon';
  description: string;
  values?: string[];
  /** null means unset: an optional prop with no value. */
  default?: string | boolean | number | null;
  /** For a string or icon prop: a sample value for generated stories and docs, never seen by the component. */
  example?: string;
  required?: boolean;
  /** A boolean prop: every use that sets it true must also set this prop. */
  'required-with'?: string;
  state?: State;
  /** ADR 042: the prop is deprecated; replacement names another prop of this component. */
  deprecated?: Deprecation;
  /** ADR 042: enum values that are deprecated; each replacement names another value. */
  'deprecated-values'?: Record<string, Deprecation>;
}

export interface Behavior {
  /** A WAI-ARIA Authoring Practices pattern, or none. */
  pattern: string;
  events?: Record<string, { description: string; 'blocked-by'?: State[] }>;
}

export interface Accessibility {
  role: string;
  /** The part that plays the role, when it is not the root (ADR 047). */
  part?: string;
  /** The string prop that gives the accessible name. */
  name?: string;
  /** The text parts read after the name, each while it is shown. */
  'described-by'?: string[];
  /** The text parts announced when they appear, without moving focus. */
  announced?: string[];
  keyboard?: Array<{ keys: string[]; fires: string }>;
  focus?: { 'tab-stop': boolean; disabled?: 'focusable' | 'skipped' };
  states?: Partial<Record<State, string>>;
  contrast?: { text?: number; 'non-text'?: number };
}

export interface Spec {
  schema: 1;
  name: string;
  title: string;
  description: string;
  status: 'draft' | 'beta' | 'stable';
  /** ADR 042: the component is deprecated; replacement names another spec. */
  deprecated?: Deprecation;
  /** An id from specs/categories.yaml. */
  category: string;
  anatomy: Record<string, Part>;
  props?: Record<string, Prop>;
  /** hug: sized by its content (the default); fill: takes its parent's width, and may respond to it (ADR 020). */
  width?: 'hug' | 'fill';
  states?: State[];
  tokens: {
    base: Layer;
    variants?: Record<string, Record<string, Layer>>;
    sizes?: Record<string, Layer>;
    /** Per container step (a container.<step> token), narrowest first; each applies at its width and wider. */
    containers?: Record<string, Layer>;
    states?: Partial<Record<State, Layer>>;
  };
  behavior: Behavior;
  accessibility: Accessibility;
  usage?: { do?: string[]; dont?: string[] };
}
