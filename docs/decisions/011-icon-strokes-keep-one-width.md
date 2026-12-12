# ADR 011: Icon strokes keep one width at every size, set by the icon.stroke-width token

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-07, by Ben Averill, in the milestone 3 review)
- Components: icon

## Context

Lucide glyphs are drawn as strokes on a 24-unit grid, with `stroke-width="2"` on the root svg element. Drawn as is, the stroke scales with the icon: 2px at 24px, but about 1.3px at 16px and 2.3px at 28px. Datum's icon sizes follow the line heights of the type scale and the density axis (`icon.size.sm` is 20px comfortable and 16px compact), so the same glyph would change weight with every size and density.

Some facts were already fixed:

- **The owner's choices, made in chat and stated in the brief** (Icon and Typography Tokens): an `icon.stroke-width` token, Lucide's `absoluteStrokeWidth` on, and selected states shown by color or background rather than filled glyphs.
- **Units.** ADR 008 keeps line weights in px (borders, focus rings, hairlines), while sizes are rem.
- **The spec format.** Binding properties form a closed list in `schema/spec.schema.json`, each taking one token type. It had no property for a stroke.
- **Lucide's React package** offers `absoluteStrokeWidth`, which divides the stroke width by the icon's scale so the rendered stroke stays the given width.

## Decision

1. **`icon.stroke-width` is a semantic dimension token in px**, in `tokens/semantic/base.json`, referencing `dimension.border.thick` (2px, Lucide's own default and a placeholder value). No axis changes it.
2. **Specs gain a sixteenth binding property, `stroke-width`** (a dimension token): the width of the strokes a part is drawn with, the same at every size of the part. The Icon spec binds `glyph.stroke-width: icon.stroke-width` in its base layer.
3. **Every renderer keeps the stroke at that width at every size**: React the way Lucide's `absoluteStrokeWidth` does it (m4-icon; the generated Icon draws Lucide's elements itself, so it uses `vector-effect: non-scaling-stroke`, as the Iconography page does), Figma by binding the variable to the glyph's stroke (m6), and Storybook's Iconography page with `vector-effect: non-scaling-stroke`.
4. **A selected or active state changes color or background, never the glyph.** Datum has no filled glyph variants, and no prop swaps one in.

## Alternatives considered

- **Lucide's default, a stroke that scales with the icon.** The weight would change with size and density, so a 16px icon beside small text would look lighter than the same icon at 24px, and icons would stop matching the weight of the text beside them.
- **A stroke width per icon size** (`icon.size.sm.stroke-width` and so on). It could tune weight per size, but each would need a value in every density, the owner asked for one width, and nothing needs the extra control yet.
- **Optical sizes** (Material Symbols' optical size axis, Carbon's separate 16 and 20 pixel glyphs): a glyph drawn for each size range, with weight and detail tuned to it. It looks best, but Lucide draws one 24 pixel grid, so it would need a second icon source or variable fonts. A constant stroke gets most of the benefit, an even weight beside text, from the one source.
- **No token, `absoluteStrokeWidth` with Lucide's 2px hardcoded in the generators.** The stroke width would then be a value outside the tokens, which principle 4 forbids, and a brand could not change it.
- **Filled glyphs for selected states.** Lucide draws outlines only, so a filled set would mean a second icon source and a prop to switch between them. Color and background can show selection with the tokens a component already binds, from one icon source.

## Consequences

- **Easier:** one token changes the weight of every icon in every output, a brand can give its icons a different weight by overriding it, and icons keep a constant weight beside text in both densities.
- **Harder:** the binding property list grows to 16, so every generator must handle `stroke-width` (only Icon binds it today). A glyph drawn at an unusually large size will look light, since its stroke does not grow; a component that needs a heavier stroke binds another token.
- **Follow-up:** m4-icon applies the token with non-scaling strokes (done); m6 binds the Figma stroke to the `icon.stroke-width` variable; m3-adrs adds the property to the spec format summary.

## Links

- [ADR 008: token outputs and units](008-token-outputs.md)
- [ADR 009: the icon set is a foundation](009-icon-set-in-foundations.md)
- [ADR 010: glyph names are an icon prop type](010-glyph-names-are-an-icon-prop-type.md)
- [The brief](../product-brief.md), Icon and Typography Tokens
- `tokens/semantic/base.json`, `schema/spec.schema.json`, `specs/icon/icon.spec.yaml`, `storybook/blocks/icons.css`
