# ADR 008: Token outputs are committed, CSS sizes are rem except borders and radius, and each platform gets its own unit rules

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-07, by Ben Averill)

## Context

The brief asks for the tokens to build to CSS (cascade layers, `light-dark()`), TypeScript, Figma variables, and at least one native format, to prove the pipeline is platform-agnostic. The milestone 2 proposal, approved by the owner, decided that `packages/tokens/` is committed (decision 5) and that Swift is the native format (decision 6).

The rest came up while building the outputs:

- **CSS units.** During the CSS work the owner set a unit policy:
  - rem for font sizes, line heights, letter spacing, spacing, control and icon sizes, and breakpoints
  - px for border widths, focus ring and outline widths, hairlines, shadows, and radius

  In review the owner also asked for the focus ring offset in px.
- **Figma line height.** Figma binds a text style's line height in px, while DTCG typography uses a ratio.
- **Swift units.** Swift has no rem and no custom properties.

This ADR collects those decisions. ADRs 004 to 007 cover the token model itself.

## Decision

1. **The package is committed.**
   - `ds build` writes the whole of `packages/tokens/`, with a `GENERATED.md` saying never to edit it by hand.
   - Files the build does not produce are removed when writing.
   - `ds build --check`, run in CI, fails on any difference or stray file.
2. **CSS** (`css/datum.css`):
   - Dimensions are authored in px and written in rem (16px is 1rem) by default.
   - A group or token marked `"$extensions": { "org.datum.css": { "unit": "px" } }` stays px. Today that covers `dimension.border`, `dimension.radius`, `dimension.offset`, `border.width`, and the `focus.ring` group (width and offset).
   - A px token may only reference px tokens, and the marker is only valid on dimensions; `ds validate` checks both.
   - Layering and re-declaration follow ADR 004.
3. **TypeScript** (`ts/tokens.ts`): `cssVar` for every token, and every token resolved in every permutation in the same units as the CSS. A reference takes the unit of the token it resolves to. The repo typecheck includes the file.
4. **Figma** (`figma/variables.json`, a payload that milestone 6 pushes):
   - **Collections and modes:** one collection per resolver layer (sets as single-mode collections, each modifier with a mode per context). Primitives and brand slots are hidden from publishing.
   - **Values:** references stay aliases. Colors are sRGB 0 to 1, dimensions are px numbers, and a font family is the first named family in its stack.
   - **Text styles:** each typography token becomes a text style bound to variables, and typography may only live in a set (a text style has no modes).
   - **Line height:** a `lineHeight` that references a ratio token binds to its px twin, the same path with `line-height` read as `leading`. For example, `type.md.line-height` binds to `type.md.leading`. The build fails when the twin is missing. A literal ratio becomes px only when the font size is literal too.
5. **Swift** (`swift/DatumTokens.swift`):
   - **Generator:** written by the CLI rather than Style Dictionary's Swift formats, so it follows the resolver permutations.
   - **API:** one property per token in lower camel case, one resolved value set per permutation, and `DatumTokens.resolve(brand:theme:density:)` with the resolver defaults.
   - **Values:** dimensions in points (1px is 1pt), sRGB colors, whole font stacks, and `DatumTypography` with a ratio line height.
   - **Platforms:** the file has no imports, so CI typechecks it on Linux with `swiftc -typecheck`; a SwiftUI `Color` accessor is added where SwiftUI exists.
   - **Name collisions:** two paths that become one Swift name fail the build.
6. **Explorer data** (`explorer.json`) feeds the Storybook token explorer. It is not an API for apps.

## Alternatives considered

- **Gitignore `packages/tokens/`** like `storybook/.generated/`. Pull requests would no longer show which outputs a token change touches, which the brief asks reviewers to see (proposal decision 5).
- **All dimensions in px.** Text and spacing would ignore the reader's font size setting, an accessibility regression.
- **All dimensions in rem.** Borders, focus rings, and radii would grow with the reader's font size, where designers expect hairlines and corners to stay fixed. The owner's policy keeps them px.
- **Figma line height as a literal percentage.** A literal cannot follow density, which changes the line height of body and control text. Binding to a px variable keeps it switching with the density mode.
- **Style Dictionary's built-in Swift formats.** They write one flat file per build and know nothing of the resolver permutations, so Datum would need eight builds and a wrapper to pick between them.
- **Kotlin or Android XML as the native format.** Equally valid; the proposal chose Swift because one value set per permutation fits the axes model.

## Consequences

- Every token change shows its effect on all five outputs in the pull request diff, and drift cannot merge.
- Authors need to know about one marker (`org.datum.css` unit px) and one naming pair (`line-height` and `leading`); `tokens/AGENTS.md` states both, and the build names the fix when either is missed.
- Figma and Swift keep px everywhere, so designers see the same numbers as the source.
- The SwiftUI accessor is not compiled in CI (Linux has no SwiftUI). An Apple runner could cover it later, if a native consumer appears.
- Follow-up in milestone 6: push the Figma payload (ADR 001's upsert, preflight, and chunking rules). Milestone 7: versioning, changelog, and deprecation for the package.

## Links

- [ADR 001](001-spike-findings.md): the spike's outputs and Figma findings
- [ADR 004](004-axis-model.md): layering and re-declaration in CSS
- [ADR 006](006-fixed-type-scale.md): leading tokens beside each ratio
- [Milestone 2 proposal](../proposals/m2-token-pipeline.md): decisions 5 and 6
- [Product brief](../product-brief.md): Layer 1: Tokens, Enterprise Readiness (multi-platform output)
- `cli/src/lib/tokens/css.ts`, `units.ts`, `typescript.ts`, `figma.ts`, `swift.ts`, `explorer.ts`; `cli/src/stages/build-tokens.ts`
