# ADR 006: A fixed type scale, moved one step by density, with icon sizes tied to line height

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-06, by Ben Averill, approving the milestone 2 proposal, decisions 7 and 8)

## Context

The brief asks for typography tokens (family, size scale, line height, weight, and letter spacing) as primitives, combined into semantic composites per the DTCG typography type, with each brand free to map its own families. The scale is fixed, not fluid, so sizes are identical in Figma and code. Density adjusts sizes and line heights. Icon size tokens tie to the type scale. The brief asks for an ADR recording the decision against fluid type.

DTCG typography expects `lineHeight` as a number (a ratio of the font size). Figma binds line height in px. Designers usually think of each step as a size and a leading in whole pixels.

## Decision

1. **A fixed scale, authored as a definition.**
   - `tokens/primitives/type-scale.json` (schema: `schema/type-scale.schema.json`) lists steps 100 to 800. Each step has a font size and a leading in whole px.
   - The build expands each step into three tokens:
     - `font.size.<step>` (dimension)
     - `font.leading.<step>` (dimension)
     - `font.line-height.<step>` (number): the ratio of leading to size, rounded up to four decimals, so the line box never falls short of the leading (16/24 gives 1.5; 24/32 gives 1.3334, not 1.3333).
   - No sizes depend on the viewport.
2. **Families, weights, and spacing.** `tokens/primitives/font.json` holds family stacks, weights, and letter spacing. Brands choose families through slots (`brand.font.family.body`, `brand.font.family.heading`), so brand B can use serif headings.
3. **Density moves one step.**
   - Density files define `type.{sm,md,lg}.{font-size,line-height,leading}`.
   - Comfortable uses steps 200, 300, and 400; compact uses 100, 200, and 300.
   - Body, label, and control text follow these steps; headings keep fixed steps (500, 600, 700) in both densities.
4. **Composites.**
   - `typography.{body,label,heading}.{sm,md,lg}` are DTCG typography tokens in the `semantic` set. Each names all five properties, and `ds validate` rejects a missing or unknown one.
   - CSS writes each composite as a `font` shorthand plus a separate letter-spacing property.
5. **Icon sizes follow line height.** `icon.size.{sm,md,lg}` alias `type.{sm,md,lg}.leading`, so an icon and its label share a row height in both densities with no extra rule (proposal decision 8).
6. **Placeholder values.** The system UI stack and placeholder sizes stand until the owner makes real type decisions.

### Where milestone 2 differs from the proposal

- **Two files instead of one `typography.json`.** The scale became a definition file expanded at build time (like the palette scales), and the remaining primitives went to `font.json`. Composite tokens are unchanged.
- **Leading is a token beside the ratio.** Each step and each density text step carries a px leading next to the ratio. Icons use it, and the Figma payload binds text style line height to it (ADR 008).

## Alternatives considered

- **Fluid type** (`clamp()` sizes that scale with the viewport). Figma has no equivalent, so design and code would show different sizes at most widths, and every density and brand combination would need its own curve. The brief rules it out; density covers the need for denser screens.
- **Typing every size and line height by hand.** Ratios drift from the intended pixel leading and round to line boxes a fraction of a pixel short. Generating the ratio from size and leading keeps them in step.
- **A separate set of compact sizes** (instead of moving one step). It doubles the scale to maintain; one step down keeps both densities on the same scale.
- **Fixed icon sizes** (16, 20, 24). Icons and text drift apart when density changes the leading. Aliasing the leading keeps them aligned by construction.

## Consequences

- Figma and code show the same sizes, because both read the same fixed values.
- Changing the scale is one edit to `type-scale.json`; every size, leading, ratio, composite, and icon size follows.
- Real type decisions (families, sizes) are still open; the scale structure does not change when they land.
- The CSS writes sizes in rem (ADR 008), so text and icons follow the reader's font size even though the scale is fixed.

## Links

- [ADR 004](004-axis-model.md): the density axis
- [ADR 008](008-token-outputs.md): units and the Figma line-height rule
- [Milestone 2 proposal](../proposals/m2-token-pipeline.md): decisions 7 and 8
- [Product brief](../product-brief.md): Icon and Typography Tokens
- `cli/src/lib/tokens/type-scale.ts`, `tokens/primitives/type-scale.json`, `tokens/primitives/font.json`, `tokens/semantic/base.json`
