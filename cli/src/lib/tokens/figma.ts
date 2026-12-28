// Figma variable payload: the data milestone 6 pushes into Figma (ADR 001). Nothing here talks to
// Figma; this module only describes what should exist there.
//
// - One collection per resolver layer: sets are single-mode collections, and each modifier is a
//   collection with one mode per context. Designers switch brand, theme, and density per frame.
// - A reference becomes a variable alias, so alias chains survive (theme to brand slot to palette).
//   Figma resolves an alias in the consuming frame's modes, so axis-dependent tokens need no special
//   handling here, unlike CSS.
// - Values are what Figma stores: colors as sRGB 0 to 1, dimensions as px numbers, font families as one
//   family name (the first entry in the stack that is not a generic or system keyword).
// - Typography is not a variable type in Figma, so each typography token becomes a text style whose
//   properties are bound to variables. Figma binds line height in px, so a lineHeight that references
//   a ratio token "...line-height..." binds to its px twin, the same path with that segment as
//   "leading" (type.md.line-height to type.md.leading, font.line-height.300 to font.leading.300).
// - Primitives and brand slots are hidden from publishing: components use semantic tokens.
// - A deprecated token's variable is hidden from publishing too, with a description naming its replacement: files
//   bound to it keep working, but library users no longer see it in the picker (ADR 042).

import Color from 'colorjs.io';
import type { Issue } from '../issues.ts';
import type { Resolver } from './resolver.ts';
import { layerOf } from './resolver.ts';
import type { TokenRecord } from './style-dictionary.ts';
import { tokenDeprecation } from './deprecation.ts';

export const FIGMA_PAYLOAD_VERSION = 1;
const HIDDEN = new Set(['set:primitives', 'modifier:brand']);
const DEFAULT_MODE = 'default';
const GENERIC_FAMILIES = new Set(['system-ui', '-apple-system', 'blinkmacsystemfont', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'ui-rounded', 'sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'math', 'emoji', 'fangsong']);
const TYPES: Record<string, FigmaType> = { color: 'COLOR', dimension: 'FLOAT', number: 'FLOAT', fontWeight: 'FLOAT', fontFamily: 'STRING' };
const SPACES: Record<string, string> = { 'display-p3': 'p3', 'srgb-linear': 'srgb-linear', srgb: 'srgb', oklch: 'oklch', oklab: 'oklab', hsl: 'hsl', lab: 'lab' };
const REF = /^\{([^{}]+)\}$/;

export type FigmaType = 'COLOR' | 'FLOAT' | 'STRING';
export type FigmaValue = { alias: string } | { r: number; g: number; b: number; a: number } | number | string;

export interface FigmaVariable {
  name: string;
  type: FigmaType;
  valuesByMode: Record<string, FigmaValue>;
  /** ADR 042: the description of a deprecated variable, which ds figma sync also hides from publishing. */
  deprecated?: string;
}

export interface FigmaCollection {
  name: string;
  /** The resolver layer: set:<name> or modifier:<name>. */
  layer: string;
  modes: string[];
  defaultMode: string;
  hiddenFromPublishing: boolean;
  variables: FigmaVariable[];
}

export interface FigmaTextStyle {
  name: string;
  fontFamily: FigmaValue;
  fontSize: FigmaValue;
  fontWeight: FigmaValue;
  letterSpacing: FigmaValue;
  lineHeight: FigmaValue;
}

export interface FigmaPayload {
  version: number;
  collections: FigmaCollection[];
  textStyles: FigmaTextStyle[];
}

const figmaName = (path: string) => path.replaceAll('.', '/');
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const round = (n: number) => Number(n.toFixed(5));

/** A DTCG color object as Figma's sRGB 0 to 1 channels, mapped into sRGB if it falls outside. */
export function figmaColor(v: unknown): { r: number; g: number; b: number; a: number } {
  const c = v as { colorSpace?: string; components?: number[]; alpha?: number };
  const space = c && typeof c === 'object' ? SPACES[c.colorSpace ?? ''] : undefined;
  if (!space || !Array.isArray(c.components)) throw new Error(`cannot convert ${JSON.stringify(v)} to an sRGB color for Figma`);
  const [r, g, b] = new Color(space, c.components as [number, number, number]).to('srgb').toGamut().coords;
  return { r: round(r!), g: round(g!), b: round(b!), a: round(c.alpha ?? 1) };
}

/** The first real family in a CSS font stack, since a Figma text style uses one installed font. */
export function figmaFamily(v: unknown): string {
  const list = (Array.isArray(v) ? v : [v]).map(String);
  const found = list.find((f) => !GENERIC_FAMILIES.has(f.toLowerCase()));
  if (!found) throw new Error(`the font stack ${JSON.stringify(v)} names no family Figma can use; add a named family`);
  return found;
}

function px(v: unknown): number {
  const d = v as { value?: number; unit?: string };
  if (d && typeof d === 'object' && typeof d.value === 'number') {
    if (d.unit === 'px') return d.value;
    if (d.unit === 'rem') return d.value * 16;
  }
  throw new Error(`cannot write ${JSON.stringify(v)} as a Figma number in px`);
}

function literal(type: FigmaType, dtcgType: string, original: unknown): FigmaValue {
  if (type === 'COLOR') return figmaColor(original);
  if (dtcgType === 'dimension') return px(original);
  if (dtcgType === 'fontFamily') return figmaFamily(original);
  if (typeof original === 'number') return original;
  throw new Error(`cannot write ${JSON.stringify(original)} as a Figma ${type}`);
}

export function buildFigma(root: string, resolver: Resolver, perms: { tokens: TokenRecord[] }[]): { payload: FigmaPayload; issues: Issue[] } {
  const issues: Issue[] = [];
  const byFile = new Map([...layerOf(resolver)].map(([abs, l]) => [abs.slice(root.length + 1).replaceAll('\\', '/'), l]));
  const all = new Map<string, TokenRecord>();
  const perLayer = new Map<string, Map<string, TokenRecord>>(); // "<layer>|<mode>" -> path -> token
  for (const p of perms) {
    for (const t of p.tokens) {
      if (!all.has(t.path)) all.set(t.path, t);
      const l = byFile.get(t.file);
      if (!l) throw new Error(`${t.file} is not listed in ${resolver.file}`);
      const k = `${l.kind}:${l.name}|${l.context ?? DEFAULT_MODE}`;
      const m = perLayer.get(k) ?? (perLayer.set(k, new Map()), perLayer.get(k)!);
      if (!m.has(t.path)) m.set(t.path, t);
    }
  }
  const fail = (t: TokenRecord, fix: string) => issues.push({ severity: 'error', file: t.file, field: t.path, expected: 'a value the Figma payload can write', fix });
  const value = (t: TokenRecord, type: FigmaType, original: unknown): FigmaValue => {
    const m = typeof original === 'string' ? REF.exec(original) : null;
    return m ? { alias: figmaName(m[1]!) } : literal(type, t.type, original);
  };

  const collections: FigmaCollection[] = [];
  const textStyles: FigmaTextStyle[] = [];
  for (const layer of resolver.order) {
    const id = `${layer.kind}:${layer.name}`;
    const modes = layer.kind === 'set' ? [DEFAULT_MODE] : Object.keys(layer.contexts);
    const maps = modes.map((mode) => perLayer.get(`${id}|${mode}`) ?? new Map<string, TokenRecord>());
    const variables: FigmaVariable[] = [];
    for (const [path, t] of maps[0]!) {
      if (t.type === 'typography') {
        if (layer.kind !== 'set') {
          fail(t, 'define typography tokens in a set: a Figma text style has no modes, so its variables carry the axes');
          continue;
        }
        const style = textStyle(t);
        if (style) textStyles.push(style);
        continue;
      }
      const type = TYPES[t.type];
      if (!type) {
        fail(t, `Figma variables have no type for $type ${t.type}; use color, dimension, number, fontWeight, or fontFamily`);
        continue;
      }
      try {
        const valuesByMode = Object.fromEntries(modes.map((mode, i) => [mode, value(t, type, maps[i]!.get(path)!.original)]));
        const d = tokenDeprecation(t);
        variables.push({ name: figmaName(path), type, valuesByMode, ...(d ? { deprecated: `Deprecated: ${d.replacement ? `use ${d.replacement}. ` : ''}${d.reason}` } : {}) });
      } catch (e) {
        fail(t, e instanceof Error ? e.message : String(e));
      }
    }
    collections.push({
      name: title(layer.name),
      layer: id,
      modes,
      defaultMode: layer.kind === 'set' ? DEFAULT_MODE : (layer.default ?? modes[0]!),
      hiddenFromPublishing: HIDDEN.has(id),
      variables,
    });
  }

  function textStyle(t: TokenRecord): FigmaTextStyle | undefined {
    const o = t.original as Record<string, unknown> | string;
    if (typeof o === 'string') {
      fail(t, 'write the typography value out; a Figma text style cannot alias another text style');
      return undefined;
    }
    try {
      const part = (k: string, dtcgType: string): FigmaValue => {
        const m = typeof o[k] === 'string' ? REF.exec(o[k] as string) : null;
        if (!m) return literal(TYPES[dtcgType]!, dtcgType, o[k]);
        if (k !== 'lineHeight') return { alias: figmaName(m[1]!) };
        const target = all.get(m[1]!);
        if (target?.type === 'dimension') return { alias: figmaName(m[1]!) };
        const twin = m[1]!.split('.').map((s) => (s === 'line-height' ? 'leading' : s)).join('.');
        if (twin === m[1] || all.get(twin)?.type !== 'dimension') {
          throw new Error(`Figma binds line height in px, but {${m[1]}} is a ratio with no px twin; add ${twin === m[1] ? 'a leading token beside it' : twin} as a dimension`);
        }
        return { alias: figmaName(twin) };
      };
      // A literal ratio becomes px when the font size is literal too; otherwise it cannot follow the size.
      let lineHeight: FigmaValue;
      if (typeof o.lineHeight === 'number') {
        if (typeof o.fontSize === 'string') throw new Error('Figma binds line height in px, so a literal lineHeight needs a literal fontSize; or reference a line-height token with a leading twin');
        lineHeight = round(px(o.fontSize) * o.lineHeight);
      } else lineHeight = part('lineHeight', 'number');
      return {
        name: figmaName(t.path),
        fontFamily: part('fontFamily', 'fontFamily'),
        fontSize: part('fontSize', 'dimension'),
        fontWeight: part('fontWeight', 'fontWeight'),
        letterSpacing: part('letterSpacing', 'dimension'),
        lineHeight,
      };
    } catch (e) {
      fail(t, e instanceof Error ? e.message : String(e));
      return undefined;
    }
  }

  return { payload: { version: FIGMA_PAYLOAD_VERSION, collections, textStyles }, issues };
}
