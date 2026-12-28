// Types of packages/tokens/explorer.json, shared by the build (explorer.ts) and the Storybook explorer.
// No imports, so Storybook can use them without pulling in CLI code.

export type Tier = 'primitive' | 'brand' | 'semantic' | 'shared';

export interface ExplorerValue {
  /** The value as written in the build (CSS color, px dimension, number, font stack, typography summary). */
  value: string;
  /** For colors: the sRGB hex the value maps to. */
  hex?: string;
  /** The references followed to reach the value, nearest first. Empty for a literal. */
  chain: string[];
}

export interface ExplorerContrast {
  against: string;
  min: number;
  /** WCAG 2.2 ratio per permutation, in the order of ExplorerData.permutations. */
  ratio: number[];
  /** APCA Lc per permutation, for information only. */
  apca: number[];
}

export interface ExplorerToken {
  path: string;
  cssVar: string;
  type: string;
  tier: Tier;
  /** Set on a shared-tier token whose group is still provisional. */
  provisional?: true;
  /** ADR 042: why it is deprecated, and the token to use instead. */
  deprecated?: { reason: string; replacement?: string };
  /** The resolver layer that defines it: set:<name> or modifier:<name>. */
  layer: string;
  /** The modifiers whose context changes this token's value or chain. */
  dependsOn: string[];
  /** One entry when the value is the same in every permutation; otherwise one per permutation. */
  values: ExplorerValue[];
  contrast?: ExplorerContrast[];
}

export interface ExplorerData {
  version: number;
  axes: { name: string; contexts: string[]; default: string }[];
  /** Each combination of contexts, by modifier name, for example { brand: "a", theme: "dark", density: "compact" }. */
  permutations: { key: string; inputs: Record<string, string> }[];
  tokens: ExplorerToken[];
}
