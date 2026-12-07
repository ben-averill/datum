// Component specs: the YAML source in specs/<name>/<name>.spec.yaml, shaped by schema/spec.schema.json.
// These types mirror the schema; the schema is the authority.

export const SPECS_DIR = 'specs';
export const SPEC_SCHEMA = 'spec.schema.json';
export const specFile = (name: string) => `${SPECS_DIR}/${name}/${name}.spec.yaml`;

/** States in precedence order: when several apply at once, a later one wins. */
export const STATES = ['hover', 'pressed', 'focus-visible', 'loading', 'disabled'] as const;
export type State = (typeof STATES)[number];

export type Property =
  | 'background' | 'foreground' | 'border-color' | 'border-width' | 'radius' | 'height' | 'min-width' | 'size'
  | 'padding-inline' | 'padding-block' | 'gap' | 'typography' | 'focus-ring-color' | 'focus-ring-width' | 'focus-ring-offset';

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

/** Every token layer of a spec, each with its path in the file, in resolution order. */
export function layersOf(spec: Spec): Array<{ path: Array<string>; layer: Layer }> {
  const t = spec.tokens;
  return [
    { path: ['tokens', 'base'], layer: t.base },
    ...Object.entries(t.variants ?? {}).flatMap(([prop, values]) => Object.entries(values).map(([v, layer]) => ({ path: ['tokens', 'variants', prop, v], layer }))),
    ...Object.entries(t.sizes ?? {}).map(([v, layer]) => ({ path: ['tokens', 'sizes', v], layer })),
    ...Object.entries(t.states ?? {}).map(([s, layer]) => ({ path: ['tokens', 'states', s], layer: layer as Layer })),
  ];
}

export interface Prop {
  type: 'enum' | 'boolean' | 'string' | 'number';
  description: string;
  values?: string[];
  /** null means unset: an optional prop with no value. */
  default?: string | boolean | number | null;
  required?: boolean;
  state?: State;
}

export interface Spec {
  schema: 1;
  name: string;
  title: string;
  description: string;
  status: 'draft' | 'beta' | 'stable';
  anatomy: Record<string, Part>;
  props?: Record<string, Prop>;
  states?: State[];
  tokens: {
    base: Layer;
    variants?: Record<string, Record<string, Layer>>;
    sizes?: Record<string, Layer>;
    states?: Partial<Record<State, Layer>>;
  };
  usage?: { do?: string[]; dont?: string[] };
}
