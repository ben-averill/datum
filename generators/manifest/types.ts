// Types of packages/manifest/manifest.json (ADR 038): a compact index of the system for agents, linking to the
// generated files that hold the detail. Shared by the manifest generator, schema/manifest.schema.json, and the
// Storybook Agents / Manifest page, so no imports.

/** ADR 042: why it is deprecated, what to use instead, and the release that first shipped the deprecation (or unreleased). */
export interface ManifestDeprecation {
  reason: string;
  replacement?: string;
  migration?: string;
  since: string;
}

export interface ManifestProp {
  /** The React name, such as iconLeading. */
  name: string;
  /** The TypeScript type, such as 'primary' | 'secondary', or IconName. */
  type: string;
  default?: string;
  required: boolean;
  /** The boolean prop that requires this one when true. */
  requiredWith?: string;
  /** The state a boolean prop turns on. */
  state?: string;
  description: string;
  deprecated?: ManifestDeprecation;
  /** For an enum prop: its deprecated values. */
  deprecatedValues?: Record<string, ManifestDeprecation>;
}

export interface ManifestBinding {
  /** <part>.<property>, such as container.background. */
  target: string;
  /** Each layer that sets it, in resolution order; a later layer wins. Tokens may hold a {prop} placeholder. */
  layers: Array<{ from: string; token: string }>;
}

export interface ManifestComponent {
  name: string;
  title: string;
  description: string;
  status: string;
  deprecated?: ManifestDeprecation;
  category: string;
  /** The React component's name and its import line. */
  component: string;
  import: string;
  example: string;
  props: ManifestProp[];
  parts: Array<{ name: string; description: string; component?: string; when?: string }>;
  states: string[];
  events: Array<{ name: string; description: string; blockedBy: string[] }>;
  accessibility: {
    pattern: string;
    role: string;
    /** The prop that names it. */
    name?: string;
    keyboard: Array<{ keys: string[]; fires: string }>;
    focus?: { tabStop: boolean; disabled?: string };
    announced: Array<{ state: string; attribute: string }>;
  };
  usage: { do: string[]; dont: string[] };
  bindings: ManifestBinding[];
  /** Every token its resolved rows bind, placeholders filled in. */
  tokens: string[];
  links: { docs: string; data: string; table: string; storybook: string };
}

export interface ManifestToken {
  path: string;
  cssVar: string;
  type: string;
  tier: 'semantic' | 'shared';
  provisional?: true;
  deprecated?: ManifestDeprecation;
  /** The axes whose context changes its value. */
  dependsOn: string[];
  /** The surfaces a foreground color must stand apart from, and the minimum ratio. */
  contrast?: Array<{ against: string; min: number }>;
  /** The components whose resolved rows bind it. */
  boundBy: string[];
}

export interface Manifest {
  version: 1;
  /** Datum's version, from the root package.json (ADR 041); 0.0.0 before the first release. */
  release: string;
  name: string;
  description: string;
  /** Where the full detail lives, as paths from the repo root. */
  links: { llms: string; design: string; tokens: string; icons: string; playbooks: string; migration: string; agents: string; decisions: string; site: string };
  axes: Array<{ name: string; contexts: string[]; default: string }>;
  components: ManifestComponent[];
  /** The tokens a spec may bind: the semantic and shared tiers. Values are in links.tokens. */
  tokens: ManifestToken[];
  icons: Array<{ name: string; mirror: boolean; deprecated?: ManifestDeprecation }>;
  playbooks: Array<{ id: string; title: string; bump: string; needs: string[]; link: string }>;
  /** The published agent skills (ADR 040). */
  skills: Array<{ name: string; description: string; link: string }>;
}
