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

export interface Prop {
  type: 'enum' | 'boolean' | 'string' | 'number';
  description: string;
  values?: string[];
  default?: string | boolean | number;
  required?: boolean;
  state?: State;
}

export interface Spec {
  schema: 1;
  name: string;
  title: string;
  description: string;
  status: 'draft' | 'beta' | 'stable';
  anatomy: Record<string, { description: string }>;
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
