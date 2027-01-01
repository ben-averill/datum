// Icon's override in Figma (ADR 030, 046), since a glyph is an instance scaled to its frame, not a laid out part. A variant is a frame sized by icon.size.<size> holding an instance of one
// glyph component, scaled to fill it, so swapping the glyph (the Name property) keeps the size and tone. Tone
// colors the glyph's stroke; inherit shows color.icon.default, and a parent such as Button binds its own
// foreground on the instance, as currentColor does in CSS.

import type { FigmaTemplate, PartSpec } from './parts.ts';
import { variable } from './parts.ts';

const FALLBACK = 'color/icon/default';

export const iconTemplate: FigmaTemplate = {
  properties: (spec, ctx) => [{ name: 'Name', type: 'swap', default: String(spec.props?.name?.example ?? ctx.glyphs[0]), preferred: ctx.glyphs }],
  tree: (spec, row): PartSpec => {
    const glyph = row.parts.glyph!;
    const b = glyph.bindings;
    const bind: Record<string, string> = b.size ? { size: variable(b.size.token) } : {};
    return {
      part: spec.name,
      kind: 'component',
      bind,
      children: [{
        part: 'glyph',
        kind: 'glyph',
        glyph: String(spec.props?.name?.example ?? 'settings'),
        stroke: b.foreground ? variable(b.foreground.token) : FALLBACK,
        strokeWidth: b['stroke-width'] ? variable(b['stroke-width'].token) : undefined,
        position: 'fill',
        swapProperty: 'Name',
      }],
    };
  },
};
