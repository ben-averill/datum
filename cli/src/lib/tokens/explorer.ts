// Explorer data: what the Storybook token explorer shows (proposal task m2-explorer). Storybook only
// displays; everything it needs is computed here from the resolved permutations, so the explorer can
// never disagree with the build.
//
// - Each token carries its tier, its CSS custom property, the axes its value depends on, and its value
//   and alias chain in every permutation. A value that is the same everywhere is stored once.
// - Colors that declare contrast carry the WCAG 2.2 ratio (the gate) and the APCA Lc (information only)
//   against each declared surface, per permutation.

import Color from 'colorjs.io';
import type { Inputs, Resolver } from './resolver.ts';
import { layerOf, modifiers } from './resolver.ts';
import type { TokenRecord } from './style-dictionary.ts';
import { CONTRAST_KEY, apcaContrast, contrastRatio } from './contrast.ts';
import { sharedGroups } from './shared-tier.ts';
import type { ExplorerData, ExplorerToken, ExplorerValue, Tier } from './explorer-types.ts';

export type * from './explorer-types.ts';

export const EXPLORER_VERSION = 1;
const REF = /^\{([^{}]+)\}$/;

const round = (n: number, d: number) => Number(n.toFixed(d));

function hexOf(css: string): string {
  return new Color(css).toGamut({ space: 'srgb' }).to('srgb').toString({ format: 'hex' });
}

function show(type: string, value: unknown): string {
  if (type === 'fontFamily') return (Array.isArray(value) ? value : [value]).join(', ');
  if (type === 'typography' && value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    return `${show('fontWeight', v.fontWeight)} ${show('dimension', v.fontSize)}/${show('number', v.lineHeight)} ${show('fontFamily', v.fontFamily)}; letter-spacing ${show('dimension', v.letterSpacing)}`;
  }
  // A literal inside a composite is not transformed, so a dimension can still be a DTCG object.
  const d = value as { value?: unknown; unit?: unknown };
  if (d && typeof d === 'object' && typeof d.value === 'number' && typeof d.unit === 'string') return `${d.value}${d.unit}`;
  if (typeof value === 'number') return String(value);
  return typeof value === 'string' ? value : JSON.stringify(value);
}

export function buildExplorer(root: string, resolver: Resolver, perms: { key: string; inputs: Inputs; tokens: TokenRecord[] }[]): ExplorerData {
  const mods = modifiers(resolver);
  const shared = sharedGroups(root, resolver);
  const byFile = new Map([...layerOf(resolver)].map(([abs, l]) => [abs.slice(root.length + 1).replaceAll('\\', '/'), l]));
  const maps = perms.map((p) => new Map(p.tokens.map((t) => [t.path, t])));

  const valueIn = (i: number, t: TokenRecord): ExplorerValue => {
    const chain: string[] = [];
    let o = t.original;
    for (let n = 0; n < 64; n++) {
      const m = typeof o === 'string' ? REF.exec(o) : null;
      if (!m) break;
      chain.push(m[1]!);
      o = maps[i]!.get(m[1]!)?.original;
    }
    const value = show(t.type, t.value);
    return t.type === 'color' ? { value, hex: hexOf(value), chain } : { value, chain };
  };

  const tokens: ExplorerToken[] = [];
  for (const t of perms[0]?.tokens ?? []) {
    const l = byFile.get(t.file);
    const layer = l ? `${l.kind}:${l.name}` : 'unknown';
    const group = [...shared.keys()].find((g) => t.path.startsWith(`${g}.`));
    const tier: Tier = layer === 'set:primitives' ? 'primitive' : layer === 'modifier:brand' ? 'brand' : group ? 'shared' : 'semantic';
    const all = perms.map((_, i) => valueIn(i, maps[i]!.get(t.path) ?? t));
    const same = all.every((v) => JSON.stringify(v) === JSON.stringify(all[0]));

    // An axis matters when two permutations that differ only in that axis disagree.
    const dependsOn = mods
      .filter((m) => {
        const seen = new Map<string, string>();
        return perms.some((p, i) => {
          const rest = JSON.stringify(Object.entries(p.inputs).filter(([k]) => k !== m.name));
          const v = JSON.stringify(all[i]);
          if (!seen.has(rest)) seen.set(rest, v);
          return seen.get(rest) !== v;
        });
      })
      .map((m) => m.name);

    const entry: ExplorerToken = { path: t.path, cssVar: `--${t.name}`, type: t.type, tier, layer, dependsOn, values: same ? [all[0]!] : all };
    if (group && shared.get(group)!.provisional) entry.provisional = true;

    const raw = t.extensions?.[CONTRAST_KEY] as { against: string; min: number } | { against: string; min: number }[] | undefined;
    if (raw && t.type === 'color') {
      entry.contrast = (Array.isArray(raw) ? raw : [raw]).map((d) => {
        const pairs = maps.map((m) => [String(m.get(t.path)!.value), String(m.get(d.against)!.value)] as const);
        return {
          against: d.against,
          min: d.min,
          ratio: pairs.map(([fg, bg]) => round(contrastRatio(fg, bg), 2)),
          apca: pairs.map(([fg, bg]) => round(apcaContrast(fg, bg), 1)),
        };
      });
    }
    tokens.push(entry);
  }

  return {
    version: EXPLORER_VERSION,
    axes: mods.map((m) => ({ name: m.name, contexts: Object.keys(m.contexts), default: m.default ?? Object.keys(m.contexts)[0]! })),
    permutations: perms.map((p) => ({ key: p.key, inputs: p.inputs })),
    tokens,
  };
}
