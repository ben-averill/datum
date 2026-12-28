// Types of packages/docs/<name>.json, the data of a component's docs page (ADR 033). Shared by the docs
// generator and the Storybook ComponentDocs block, so no imports: Storybook uses them without CLI code.

/** ADR 042: why it is deprecated, what to use instead, and the release that first shipped the deprecation. */
export interface DocsDeprecation {
  reason: string;
  /** A component's spec name, a prop's React name, a value, or a token path. */
  replacement?: string;
  /** A note for what the migration guide cannot generate. */
  migration?: string;
  /** A version, or unreleased. */
  since: string;
}

export interface DocsProp {
  /** The React name, such as iconLeading. */
  name: string;
  /** The TypeScript type, such as 'primary' | 'secondary', or IconName. */
  type: string;
  default?: string;
  required: boolean;
  /** The boolean prop that requires this one when true, in React's name. */
  requiredWith?: string;
  /** The state a boolean prop turns on. */
  state?: string;
  description: string;
  deprecated?: DocsDeprecation;
  /** For an enum prop: its deprecated values. */
  deprecatedValues?: Record<string, DocsDeprecation>;
}

export interface DocsBinding {
  part: string;
  property: string;
  token: string;
}

export interface DocsRowBinding extends DocsBinding {
  /** The layer that set it: base, variants.<prop>.<value>, sizes.<value>, containers.<step>, or states.<state>. */
  from: string;
  /** The part a foreground is taken from, when the part does not bind it itself. */
  inherited?: string;
}

export interface DocsTokenValue {
  value: string;
  hex?: string;
}

export interface DocsToken {
  cssVar: string;
  type: string;
  tier: string;
  provisional?: true;
  /** The axes whose context changes the value. */
  dependsOn: string[];
  /** One value when it is the same in every permutation; otherwise one per permutation, in DocsData.permutations order. */
  values: DocsTokenValue[];
  deprecated?: DocsDeprecation;
}

export interface DocsLink {
  label: string;
  /** The path from the repo root. */
  path: string;
  /** A web address for it, or the path when the project names no repository. */
  href: string;
}

export interface DocsDecision {
  number: string;
  title: string;
  status: string;
  href: string;
}

export interface DocsData {
  version: 1;
  name: string;
  title: string;
  description: string;
  status: string;
  deprecated?: DocsDeprecation;
  category: { id: string; title: string };
  /** The React component's name, such as Button. */
  component: string;
  /** The import line, such as import { Button } from '@datum/react'. */
  import: string;
  /** A use with the required props and their examples, such as <Button label="Save" />. */
  example: string;
  usage: { do: string[]; dont: string[] };
  anatomy: Array<{ part: string; description: string; component?: string; when?: string }>;
  props: DocsProp[];
  events: Array<{ name: string; description: string; blockedBy: string[] }>;
  states: string[];
  /** The props the token layers depend on, with their values: a row is one combination of them and a state. */
  dimensions: Array<{ prop: string; values: string[] }>;
  /** The spec's token layers in resolution order, each with the bindings it sets. */
  layers: Array<{ title: string; from: string; bindings: DocsBinding[] }>;
  /** Every row of the resolved table, with each part property's token. */
  rows: Array<{ props: Record<string, string>; container?: string; state: string; bindings: DocsRowBinding[] }>;
  axes: Array<{ name: string; contexts: string[]; default: string }>;
  /** Each combination of axis contexts, in the order of DocsToken.values. */
  permutations: Array<Record<string, string>>;
  /** Every token the rows bind, with its value in each permutation. */
  tokens: Record<string, DocsToken>;
  accessibility: {
    pattern: string;
    /** The pattern's page in the WAI-ARIA Authoring Practices, for a pattern other than none. */
    patternUrl?: string;
    role: string;
    /** The prop that names it, in React's name. */
    name?: string;
    keyboard: Array<{ keys: string[]; fires: string }>;
    focus?: { tabStop: boolean; disabled?: string };
    /** How each state is announced, such as disabled by aria-disabled. */
    announced: Array<{ state: string; attribute: string }>;
    contrast: { text?: number; nonText?: number };
    /** What npm run test-storybook checks for this component (ADR 022): the modes, and the checks in each. */
    tests: { modes: string[]; checks: string[]; ci?: string };
  };
  decisions: DocsDecision[];
  source: DocsLink[];
}
