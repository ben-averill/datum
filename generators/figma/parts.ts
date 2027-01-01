// Shared pieces of the Figma renderer and overrides (ADRs 030 and 046): the shape of a part tree the runtime builds, and how each
// spec binding property becomes a Figma field. A binding a part's kind cannot carry fails generation and is
// named, as a raw value in CSS does (ADR 025), so nothing is silently dropped on the way to Figma.

import type { FigmaPayload, FigmaValue } from '../../cli/src/lib/tokens/figma.ts';
import type { ResolvedPart, ResolvedRow, ResolvedTable } from '../../cli/src/lib/expand.ts';
import type { Property, Spec } from '../../cli/src/lib/specs.ts';
import type { Issue } from '../../cli/src/lib/issues.ts';

/** One node of a variant, fully resolved: every value is a variable name, a text style, or a glyph. */
export interface PartSpec {
  part: string;
  kind: 'component' | 'frame' | 'text' | 'instance' | 'glyph';
  /**
   * Figma field to variable name: fills, strokes, strokeWeight, itemSpacing, minHeight, minWidth, width, height,
   * or a shorthand the runtime expands: radius (four corners), paddingInline, paddingBlock, size (width and height).
   */
  bind?: Record<string, string>;
  layout?: { direction: 'HORIZONTAL' | 'VERTICAL' };
  strokeAlign?: 'INSIDE' | 'OUTSIDE' | 'CENTER';
  /** A text part's style and placeholder text. */
  style?: string;
  text?: string;
  /** An instance: the component set id and variant name, or a glyph. */
  set?: string;
  variant?: string;
  glyph?: string;
  /** The color and width of the glyph inside an instance. */
  stroke?: string;
  strokeWidth?: string;
  /** Kept in the layout but invisible, as CSS visibility: hidden does. */
  hidden?: boolean;
  /** Placed out of the layout: centered, around the parent as a focus ring, or filling it. */
  position?: 'center' | 'ring' | 'fill';
  offset?: number;
  /** A nested instance whose own properties show on the parent's instances. */
  exposed?: boolean;
  textProperty?: string;
  visibleProperty?: string;
  swapProperty?: string;
  children?: PartSpec[];
}

export interface PropertySpec {
  name: string;
  type: 'text' | 'boolean' | 'swap';
  default: string | boolean;
  /** For a swap: the glyphs offered. */
  preferred?: string[];
}

export interface Context {
  tables: Map<string, ResolvedTable>;
  specs: Spec[];
  payload: FigmaPayload;
  glyphs: string[];
  issues: Issue[];
  resolve: (name: string) => FigmaValue | undefined;
}

export interface FigmaTemplate {
  /** The Figma component properties beyond the variant props. */
  properties: (spec: Spec, ctx: Context) => PropertySpec[];
  /** One variant's part tree, from one row of the resolved table. */
  tree: (spec: Spec, row: ResolvedRow, ctx: Context) => PartSpec;
}

export const title = (s: string) => (s.charAt(0).toUpperCase() + s.slice(1)).replaceAll('-', ' ');
/** A token path as its Figma variable or style name. */
export const variable = (token: string) => token.replaceAll('.', '/');

/** A row's variant name: each prop the layers depend on, then the state when there is more than rest. */
export function variantName(table: ResolvedTable, row: { props: Record<string, string>; state?: string }): string {
  const pairs = table.dimensions.map((d) => `${title(d.prop)}=${row.props[d.prop]}`);
  if (table.states.length > 1) pairs.push(`State=${row.state ?? 'rest'}`);
  return pairs.join(', ');
}

/** The variant of a child component a part uses: its props, then the child spec's defaults. */
export function childVariant(child: Spec, table: ResolvedTable, props: Record<string, unknown> = {}): string {
  const values: Record<string, string> = {};
  for (const d of table.dimensions) values[d.prop] = String(props[d.prop] ?? child.props?.[d.prop]?.default ?? d.values[0]);
  return variantName(table, { props: values, state: 'rest' });
}

/** Figma fields for each binding property on a frame. foreground passes to the parts inside, as in CSS. */
const FRAME_FIELDS: Partial<Record<Property, string[]>> = {
  background: ['fills'],
  'border-color': ['strokes'],
  'border-width': ['strokeWeight'],
  radius: ['radius'],
  'min-height': ['minHeight'],
  height: ['height'],
  'min-width': ['minWidth'],
  size: ['size'],
  'padding-inline': ['paddingInline'],
  'padding-block': ['paddingBlock'],
  gap: ['itemSpacing'],
  foreground: [],
};
const TEXT_FIELDS: Partial<Record<Property, string[]>> = { foreground: ['fills'], typography: [] };
/** Focus ring properties go to a ring part of their own, since Figma has no outline offset (ADR 030). */
const RING = new Set<Property>(['focus-ring-color', 'focus-ring-width', 'focus-ring-offset']);

/**
 * A part's bindings as Figma fields, for a frame or a text part.
 * A property its kind cannot carry is an error naming the part and the property.
 */
export function bindingsOf(spec: Spec, partName: string, part: ResolvedPart, kind: 'frame' | 'text', issues: Issue[], skip: ReadonlySet<Property> = RING): Record<string, string> {
  const map = kind === 'frame' ? FRAME_FIELDS : TEXT_FIELDS;
  const out: Record<string, string> = {};
  for (const [prop, b] of Object.entries(part.bindings) as Array<[Property, { token: string }]>) {
    if (skip.has(prop)) continue;
    const fields = map[prop];
    if (!fields) {
      if (!issues.some((i) => i.field === `anatomy.${partName}` && i.expected.includes(prop))) {
        issues.push({ severity: 'error', file: `specs/${spec.name}/${spec.name}.spec.yaml`, field: `anatomy.${partName}`, expected: `a binding the Figma generator can draw on a ${kind} part, but ${partName} binds ${prop}`, fix: `map ${prop} for ${kind} parts in generators/figma/parts.ts, or bind it on another part` });
      }
      continue;
    }
    for (const f of fields) out[f] = variable(b.token);
  }
  return out;
}

/** The focus ring part: a frame around the parent at the offset, its stroke the ring, its radius the parent's. */
export function ringOf(part: ResolvedPart, ctx: Context): PartSpec | undefined {
  const b = part.bindings;
  if (!b['focus-ring-color'] || !b['focus-ring-width']) return undefined;
  const offset = b['focus-ring-offset'] ? Number(ctx.resolve(variable(b['focus-ring-offset'].token)) ?? 0) : 0;
  const bind: Record<string, string> = { strokes: variable(b['focus-ring-color'].token), strokeWeight: variable(b['focus-ring-width'].token) };
  if (b.radius) bind.radius = variable(b.radius.token);
  return { part: 'focus-ring', kind: 'frame', bind, strokeAlign: 'OUTSIDE', position: 'ring', offset };
}
