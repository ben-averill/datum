// React generator, Icon's override: drawing a glyph's SVG elements from the icon set, and mirroring one flagged
// for right-to-left layouts. It also writes the glyph data, which every component with an icon prop types by.

import type { IconPackage } from '../../cli/src/lib/icon-package-types.ts';
import { camel } from './props.ts';
import { banner } from './banner.ts';
import type { Override } from './render.ts';

const objectLiteral = (attrs: Record<string, string>) => `{ ${Object.entries(attrs).map(([k, v]) => `${JSON.stringify(camel(k)).replace(/^"([a-zA-Z]+)"$/, '$1')}: ${JSON.stringify(v)}`).join(', ')} }`;

function glyphsTs(pkg: IconPackage): string {
  const names = pkg.icons.map((g) => g.name);
  return `${banner(`icons/icons.yaml and ${pkg.source.package} ${pkg.source.version} (${pkg.source.license}, see LICENSE beside this file)`, 'generators/react/icon.ts')}

/** Every glyph in the icon set, by name. */
export const iconNames = [
${names.map((n) => `  ${JSON.stringify(n)},`).join('\n')}
] as const;

/** A glyph name from the icon set. */
export type IconName = (typeof iconNames)[number];

export interface Glyph {
  /** Flips horizontally in right-to-left layouts. */
  readonly mirror: boolean;
  /** The svg's child elements, as [tag, attributes]. */
  readonly nodes: ReadonlyArray<readonly [string, Readonly<Record<string, string>>]>;
}

/** Attributes every glyph's root svg shares. The stroke width here is a fallback; icon.css sets the token's. */
export const svgAttributes = ${objectLiteral(pkg.svg)} as const;

export const glyphs: Record<IconName, Glyph> = {
${pkg.icons.map((g) => `  ${JSON.stringify(g.name)}: {\n    mirror: ${g.mirror},\n    nodes: [\n${g.nodes.map(([tag, attrs]) => `      [${JSON.stringify(tag)}, ${objectLiteral(attrs)}],`).join('\n')}\n    ],\n  },`).join('\n')}
};
`;
}

// Strokes keep the icon.stroke-width token's width at every size instead of scaling
// with the 24-unit viewBox, which is what Lucide's absoluteStrokeWidth does (ADR 011). :dir(rtl) follows the
// nearest dir attribute, so a mirrored glyph flips inside any right-to-left region and not outside it.
export const iconOverride: Override = {
  reads: { props: ['name', 'label', 'size', 'tone'] },
  notes: [
    'Without a label it is decorative and hidden from assistive technology; with one it is an image named by',
    'the label. A glyph flagged to mirror flips in right-to-left layouts (icon.css).',
  ],
  react: ['createElement'],
  imports: ["import { glyphs, svgAttributes } from './glyphs.ts';"],
  setup: ['const glyph = glyphs[name];'],
  spread: ['{...svgAttributes}'],
  attributes: ["data-mirror={glyph.mirror ? '' : undefined}"],
  children: '{glyph.nodes.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}',
  css: `
.datum-icon {
  display: inline-block;
  flex: none;
  vertical-align: middle;
}
.datum-icon * {
  vector-effect: non-scaling-stroke;
}
.datum-icon[data-mirror]:dir(rtl) {
  transform: scaleX(-1);
}`,
  files: ({ icons, lucideLicense }) => [['glyphs.ts', glyphsTs(icons)], ['LICENSE', lucideLicense]],
  exports: { values: ['iconNames'], types: ['IconName'], from: './icon/glyphs.ts' },
};
