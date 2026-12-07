# Proposal: milestone 2, the token pipeline

- Date: 2026-12-06
- Status: Accepted (2026-12-06, by Ben Averill, with all nine recommendations, including colorjs.io as a dependency). Recorded as [ADR 004](../decisions/004-axis-model.md) (axis model), [ADR 005](../decisions/005-shared-control-tier.md) (shared control tier), [ADR 006](../decisions/006-fixed-type-scale.md) (fixed type scale and icon sizes), and [ADR 007](../decisions/007-oklch-scales-and-contrast.md) (OKLCH scales, palette prefix, contrast gate); decisions 5 and 6, with the unit rules found while building, are in [ADR 008](../decisions/008-token-outputs.md) (token outputs).
- Covers: what milestone 2 builds, how the token source is organized, the decisions it needs from you, and the task order

Milestone 2 turns the spike's proven token build into the real one. When it is done, `ds build` reads DTCG source from `tokens/`, validates it, and writes CSS, TypeScript, a Figma variable payload, and Swift into `packages/tokens/`. A token explorer in Storybook shows every token in every brand, theme, and density. All values stay throwaway placeholders (AGENTS.md); real color and type choices come later.

## What carries over from the spike (ADR 001)

- The axes are a DTCG 2025.10 resolver document: one `primitives` set, and modifiers `brand` (a, b), `theme` (light, dark), and `density` (comfortable, compact).
- Style Dictionary 5.8.0 does the transforms and formats. It still has no resolver support (5.8.0 is the latest release, and [issue #1590](https://github.com/style-dictionary/style-dictionary/issues/1590) is open), so the spike's small resolver adapter is ported into the CLI and replaced when support ships.
- CSS is layered and combined at runtime: one block per set or modifier context inside `@layer datum.tokens`, `light-dark()` for theme colors, and the re-declaration rule that makes nested `data-brand`, `data-theme`, and `data-density` work.
- Authoring rules: no root `$description` in token files, and a difference between contexts lives in the axis that varies. Brands map slots to primitives; the theme maps semantics to slots.
- Style Dictionary errors are caught and rewritten as file, field, expected, and fix.

## Token source layout

```
tokens/                          S  DTCG source (only place token values are authored)
  AGENTS.md                      S  naming, tiers, the axis rules, how to add a token
  resolver.json                  S  DTCG 2025.10 resolver document
  primitives/
    palette.scales.json          S  OKLCH scale definitions, expanded at build time (decision 2)
    dimension.json               S  spacing, radius, border width
    typography.json              S  font families, size and line-height steps, weights, letter spacing
  brand/a.json, brand/b.json     S  brand slots (accent, neutral, radius, font family) to primitives
  theme/light.json, dark.json    S  semantic color tier to brand slots
  density/comfortable.json,
          compact.json           S  control tier, type scale step, icon sizes
packages/tokens/                 G  the token package (committed, with GENERATED.md)
  css/datum.css                  G  layered CSS custom properties
  ts/tokens.ts                   G  typed map of every permutation
  figma/variables.json           G  collections, modes, and alias chains for M6
  swift/DatumTokens.swift        G  native output
  explorer.json                  G  data for the Storybook token explorer
schema/scale.schema.json         S  schema for palette.scales.json
```

Tiers: primitive (`palette.*`, `dimension.*`, `font.*`), semantic (`color.*`, `typography.*`, `space.*`), the provisional shared control tier (`control.sm|md|lg.*`), and component tokens only where a spec needs one (none yet).

## Decisions needed from you

Each has a recommendation. Approving this proposal as written accepts all of them.

1. **Primitive prefix: `palette`.** ADR 001 left this open. In the spike, primitives and semantics both started with `color`, so Figma showed a `color` group in two collections. Recommend `palette.blue.600` for primitives and keeping `color.*` for semantics, so the tier shows in the name everywhere.
2. **OKLCH scales are generated from a definition, not typed step by step.** Each hue is authored as a hue, a peak chroma, and the brand's lightness curve. The build expands it into 11 steps (50 to 950), lowers chroma at the light and dark ends to stay inside sRGB, and feeds the result to Style Dictionary as ordinary DTCG primitives. The expanded steps appear in every output and in the explorer, but never as a hand-editable file. The alternative, typing all 11 steps per hue in DTCG, is standard but makes "generated scales" a manual job that drifts.
3. **Contrast gate: WCAG 2.2 contrast ratio, checked in every brand and theme.** A foreground semantic token declares the surface it sits on and its minimum (4.5 for text, 3 for icons and borders) in `$extensions`, next to the token itself. `ds validate` fails when any brand and theme falls short, naming the pair, the ratio found, and the fix. APCA is reported in the explorer for information only, since WCAG 2.2 is what audits use today.
4. **Dependency: `colorjs.io`.** The scale expansion, gamut mapping, and contrast math need a color library. Style Dictionary already installs `colorjs.io` (0.5.2) for its own OKLCH transform, so recommend adding that same version as a direct dependency rather than writing color math by hand. This is beyond the core stack, so it needs your approval.
5. **The token package is committed.** `packages/tokens/` is checked in with a `GENERATED.md`, and CI's drift check fails when it does not match the source. A pull request then shows exactly which outputs changed, as the brief asks. The alternative, gitignoring it like `storybook/.generated/`, hides those diffs.
6. **Swift is the native format.** The brief allows Swift or Android. Style Dictionary has built-in Swift formats, and Swift fits the "brands times themes" model as one value set per permutation. CI checks that the file parses with `swiftc -parse` on the Ubuntu runner.
7. **Fixed type scale, density moves one step.** Sizes are identical in Figma and code (no fluid type). Compact density shifts body and control text down one step and tightens line heights. Placeholder font family: the system UI stack. Typography composites (`typography.body.md`) use the DTCG typography type, and CSS gets both a `font` shorthand and separate properties for letter spacing.
8. **Icon sizes follow line height.** `icon.size.sm|md|lg` alias the line height of the matching text step, so an icon and its label share a row height in both densities without extra rules.
9. **ADRs.** 004 the axis model (brand-agnostic components, slots versus semantics, the re-declaration rule), 005 the shared control tier and its admission rule, 006 the fixed type scale, and 007 OKLCH scales and the contrast gate (including the `palette` prefix). The brief names the first three; 007 records decisions 1 to 3.

## How validation grows

`ds validate` keeps checking `progress.yaml` and `pipeline.yaml` and adds tokens:

- the resolver document (contexts, defaults, file pointers)
- every token file against DTCG 2025.10 types, plus the scale schema
- completeness: every token in one context of a modifier exists in its other contexts
- the cross-axis rule from ADR 001
- contrast pairs (decision 3)
- the admission rule: the `control` group is provisional, so being used by fewer than two components is a warning, not an error. Until specs arrive in M3 the count is zero, and the warning says so.
- naming: lowercase, dot-separated, tier prefix matches the file's tier

## Milestone 2 tasks, in order

1. **m2-plan**: this proposal, approved by you.
2. **m2-resolver**: port the adapter into `cli/src/lib/`, add `tokens/resolver.json`, and add `ds build` (validate, then build) with `--json`.
3. **m2-oklch**: scale definitions, expansion, gamut mapping, and the contrast check.
4. **m2-semantic** and **m2-axes**: brand slots, theme semantics, completeness and cross-axis checks.
5. **m2-control**: the provisional `control.sm|md|lg` group (height, padding-inline, radius, font size, gap).
6. **m2-type** and **m2-icon-size**: the fixed scale, composites, density step, and icon sizes.
7. **m2-css**, **m2-ts**, **m2-figma-vars**, **m2-native**: the four outputs into `packages/tokens/`, with snapshot tests on a small fixture token set.
8. **m2-explorer**: a Storybook Tokens section with a brand, theme, and density toolbar, a table per tier (name, value per permutation, alias chain, contrast result), and color scale swatches.
9. **m2-adrs**: ADRs 004 to 007 accepted.
10. **Wrap-up**: `pipeline.yaml` marks `src-tokens`, `validate-tokens`, `build-tokens`, and `out-tokens` implemented; CI runs `ds build --check`; AGENTS.md, `tokens/AGENTS.md`, and `generators/AGENTS.md` are updated; `spike/` is deleted (ADR 003); stop for review.

Each task lands as its own pull request on an `m2/<topic>` branch, for you to merge.

Not in M2: component specs (M3), React and component stories (M4), lint enforcement and visual tests (M5), pushing variables to Figma (M6), and versioning, changelog, and deprecation (M7).

## Links

- [Product brief](../product-brief.md): Layer 1, Shared Control Tier, Multi-Brand Theming, Icon and Typography Tokens, Milestones
- [ADR 001](../decisions/001-spike-findings.md): spike findings this plan builds on
- [ADR 003](../decisions/003-repo-structure.md): repo structure, including `packages/tokens/` and the spike's deletion
