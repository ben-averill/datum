# ADR 007: OKLCH palette scales generated from a definition, the palette prefix, and a WCAG 2.2 contrast gate

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-06, by Ben Averill, approving the milestone 2 proposal, decisions 1 to 4 and 9)

## Context

The brief asks for OKLCH primitives with generated scales and contrast checks. The spike (ADR 001) left the primitive prefix open: primitives and semantics both started with `color`, so Figma showed a `color` group in two collections. DTCG 2025.10 colors are objects with a color space and components, and Style Dictionary 5.8.0 reads OKLCH natively. Many OKLCH colors at high chroma fall outside sRGB, which most screens show and audits measure. The scale math, gamut mapping, and contrast need a color library; Style Dictionary already installs `colorjs.io` 0.5.2 for its own transforms.

## Decision

1. **The `palette` prefix.** Primitive colors are `palette.<hue>.<step>` (for example `palette.blue.600`); semantic colors keep `color.*`. The tier shows in the name in every output, and Figma has one `color` group.
2. **Scales come from a definition.**
   - `tokens/primitives/palette.scales.json` (schema: `schema/scale.schema.json`) holds:
     - one lightness curve and one relative chroma curve over steps 50 to 950
     - each hue's angle and peak chroma
     - fixed colors such as white and black
   - The build expands each hue into 11 DTCG OKLCH tokens before Style Dictionary reads them. Nobody types palette steps by hand.
3. **Gamut fitting keeps lightness and hue.** A step that would leave sRGB gets less chroma until it fits, so its lightness (which drives contrast) and its hue stay as defined. The CSS keeps full OKLCH; Figma and Swift receive the sRGB result.
4. **A contrast gate on WCAG 2.2.**
   - A foreground color declares, next to itself, the surface it sits on and the minimum ratio: `"$extensions": { "org.datum.contrast": { "against": "color.surface.default", "min": 4.5 } }`. A token on several surfaces lists several pairs.
   - Use 4.5 for text and 3 for icons, borders, and focus indicators. Disabled states and decorative borders are exempt.
   - `ds validate` checks every pair in every permutation, after mapping both colors into sRGB. A failure names the pair, the worst ratio, the permutations that fail, and the fix.
5. **APCA for information only.** The token explorer shows the APCA Lc beside the WCAG ratio for every declared pair. It does not gate the build.
6. **`colorjs.io` 0.5.2 is a direct dependency**, the version Style Dictionary already installs (approved by the owner with the proposal).

### Where milestone 2 differs from the proposal

- **The gate runs in every permutation, not only every brand and theme.** Density does not change colors today, so the extra permutations cost little and keep the check correct if it ever does.

## Alternatives considered

- **Keep `color.*` for primitives.** Designers would see a `color` group in two Figma collections, and code readers could not tell a primitive from a semantic by its name.
- **Type all 11 steps per hue in DTCG.** Standard, but "generated scales" becomes a manual job that drifts as curves change.
- **Clip out-of-gamut colors per channel.** Clipping shifts hue and lightness unpredictably, which can break a contrast pair that passed in OKLCH. Lowering chroma keeps both.
- **APCA as the gate.** It models perceived contrast better, but audits still use WCAG 2.x, and APCA's thresholds are not yet a standard. It stays informational.
- **Hand-written color math.** OKLCH conversion, gamut mapping, and contrast are easy to get subtly wrong; the library Style Dictionary already uses is the safer source.

## Consequences

- Changing a hue, its peak chroma, or the shared curves is one edit that every step, output, and contrast check follows.
- A color change that breaks contrast in any brand, theme, or density fails `ds validate` before it reaches a component.
- Real color decisions are still open; the placeholder hues and curves change without changing this structure.
- `color.text.muted` passes WCAG in dark mode (about 7.2:1) but shows a low APCA Lc (about -50) in the explorer. Worth a look when real colors land.
- Contrast declarations travel with the token, so a new foreground color without one is easy to spot in review and in the explorer.

## Links

- [ADR 001](001-spike-findings.md): the open prefix question and the color pipeline the spike proved
- [ADR 004](004-axis-model.md): brand slots that semantic colors point at
- [Milestone 2 proposal](../proposals/m2-token-pipeline.md): decisions 1 to 4
- [Product brief](../product-brief.md): Layer 1: Tokens
- `cli/src/lib/tokens/scales.ts`, `cli/src/lib/tokens/contrast.ts`, `tokens/primitives/palette.scales.json`
