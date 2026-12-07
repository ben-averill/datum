// Types of packages/icons/icons.json, shared by the build (build-icons.ts) and the Storybook Iconography page.
// No imports, so Storybook can use them without pulling in CLI code.

export interface IconPackage {
  version: 1;
  /** Where the glyphs come from. LICENSE in the package carries the source's notice. */
  source: { package: string; version: string; license: string };
  /** Attributes for the root svg element of every glyph: viewBox, fill, stroke, and so on. Size is the consumer's. */
  svg: Record<string, string>;
  icons: IconGlyph[];
}

export interface IconGlyph {
  name: string;
  /** Flips horizontally in right-to-left layouts. */
  mirror: boolean;
  /** Lucide's search terms for the glyph. */
  tags: string[];
  /** The child elements of the svg, as [tag, attributes]. */
  nodes: [string, Record<string, string>][];
}
