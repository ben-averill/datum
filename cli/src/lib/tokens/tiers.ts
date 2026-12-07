// The tier of every token, from the resolver layer that defines it: primitives and brand slots are for
// tokens to reference, semantic and shared-tier tokens are what components bind. The explorer shows the
// tier, and the spec checks use it to keep components off primitives and brand slots.

import type { Resolver } from './resolver.ts';
import { layerOf } from './resolver.ts';
import type { TokenRecord } from './style-dictionary.ts';
import { sharedGroups } from './shared-tier.ts';
import type { Tier } from './explorer-types.ts';

export interface TokenInfo {
  type: string;
  tier: Tier;
  /** The resolver layer that defines it: set:<name> or modifier:<name>. */
  layer: string;
  /** Set on a shared-tier token whose group is still provisional. */
  provisional?: true;
}

/** Tiers a component spec may bind. */
export const BINDABLE: readonly Tier[] = ['semantic', 'shared'];

/** Every token of one permutation (every permutation has the same paths), with its type, tier, and layer. */
export function tokenInfo(root: string, resolver: Resolver, tokens: TokenRecord[]): Map<string, TokenInfo> {
  const shared = sharedGroups(root, resolver);
  const byFile = new Map([...layerOf(resolver)].map(([abs, l]) => [abs.slice(root.length + 1).replaceAll('\\', '/'), l]));
  return new Map(tokens.map((t) => {
    const l = byFile.get(t.file);
    const layer = l ? `${l.kind}:${l.name}` : 'unknown';
    const group = [...shared.keys()].find((g) => t.path.startsWith(`${g}.`));
    const tier: Tier = layer === 'set:primitives' ? 'primitive' : layer === 'modifier:brand' ? 'brand' : group ? 'shared' : 'semantic';
    const info: TokenInfo = { type: t.type, tier, layer };
    if (group && shared.get(group)!.provisional) info.provisional = true;
    return [t.path, info];
  }));
}
