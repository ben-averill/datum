// React generator, the Icon template. The spec gives the props, their defaults and descriptions, and every
// styled value; this template gives what a spec cannot say: drawing the glyph's SVG elements, hiding a
// decorative icon from assistive technology, and mirroring a glyph flagged for right-to-left layouts.
// Icon is not interactive, so it uses no React Aria component (ADR 017).

import type { Spec } from '../../cli/src/lib/specs.ts';
import type { IconPackage } from '../../cli/src/lib/icon-package-types.ts';
import { componentCss } from './css.ts';
import { camel, componentDeprecation, deprecationImport, deprecationWarnings, propBindings, propMembers } from './props.ts';
import { banner } from './banner.ts';

/** The props the template's render code reads. The generator fails if the spec stops declaring one. */
const NEEDS = ['name', 'label', 'size', 'tone'];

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

function iconTsx(spec: Spec): string {
  return `${banner('specs/icon/icon.spec.yaml', 'generators/react/icon.ts')}

import { createElement } from 'react';
import type { AriaAttributes, Ref } from 'react';
import { glyphs, svgAttributes } from './glyphs.ts';
import type { IconName } from './glyphs.ts';${deprecationImport(spec)}

/** The props of ${spec.title}, from its spec. */
export interface IconProps extends AriaAttributes {
${propMembers(spec).join('\n')}
  /** The rendered svg element. */
  ref?: Ref<SVGSVGElement>;
  /** Data attributes, passed to the svg element. */
  [attribute: \`data-\${string}\`]: string | number | boolean | undefined;
}

/**
 * ${spec.description}
 *
 * Without a label it is decorative and hidden from assistive technology; with one it is an image named by
 * the label. A glyph flagged to mirror flips in right-to-left layouts (icon.css).${componentDeprecation(spec)}
 */
export function Icon({ ${propBindings(spec).join(', ')}, ref, ...attributes }: IconProps) {
${deprecationWarnings(spec)}  const glyph = glyphs[name];
  const accessible = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg
      {...attributes}
      {...svgAttributes}
      ref={ref}
      className="datum-icon"
      data-size={size}
      data-tone={tone}
      data-mirror={glyph.mirror ? '' : undefined}
      focusable="false"
      {...accessible}
    >
      {glyph.nodes.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}
`;
}

// Layout mechanics only. Strokes keep the icon.stroke-width token's width at every size instead of scaling
// with the 24-unit viewBox, which is what Lucide's absoluteStrokeWidth does (ADR 011). :dir(rtl) follows the
// nearest dir attribute, so a mirrored glyph flips inside any right-to-left region and not outside it.
const STRUCTURE = `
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
}`;

/** The Icon component's files, keyed by their path in packages/react. */
export function iconFiles(spec: Spec, pkg: IconPackage, lucideLicense: string, steps?: Map<string, string>): Map<string, string> {
  const missing = NEEDS.filter((p) => !spec.props?.[p]);
  if (missing.length) throw new Error(`the Icon template (generators/react/icon.ts) reads the props ${missing.join(', ')}, which specs/icon/icon.spec.yaml no longer declares; update the template with the spec`);
  return new Map([
    ['src/icon/Icon.tsx', iconTsx(spec)],
    ['src/icon/icon.css', componentCss(spec, banner('specs/icon/icon.spec.yaml', 'generators/react/icon.ts', 'css'), STRUCTURE, steps)],
    ['src/icon/glyphs.ts', glyphsTs(pkg)],
    ['src/icon/LICENSE', lucideLicense],
  ]);
}
