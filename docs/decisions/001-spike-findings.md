# ADR 001: Milestone 0 spike findings for Figma generation and multi-axis tokens

- Date: 2026-12-06
- Author: Claude Code (spike agent), for the project owner
- Status: Accepted (2026-12-06, by the project owner)

## Context

The brief fixes two tools before any build work: Style Dictionary for tokens, and the Figma Console MCP for Figma generation. Both carry risk that could change the plan:

1. Can the Figma Console MCP create a component set with variants and variable bindings in an open Figma file?
2. Can Style Dictionary (v4 or later, DTCG) resolve tokens across brand (A, B), theme (light, dark), and density (compact, comfortable)?

The brief also asks to verify the current DTCG status and whether the DTCG resolver approach is usable for sets and modifiers.

All spike code lives in `/spike` and uses throwaway placeholder values. See `/spike/README.md` for how to run it.

### Versions tested

- Node 22.16.0, Windows 11
- Style Dictionary 5.8.0 (latest; v5 requires Node 22 or later)
- Figma Console MCP Desktop Bridge plugin 2.1.2, WebSocket transport, file "Datum"
- DTCG Format, Color, and Resolver modules 2025.10, the first stable release (published 28 October 2025)

## What worked

### Tokens: Style Dictionary with a DTCG 2025.10 resolver document

- The axes are authored as a real DTCG 2025.10 resolver document (`tokens/resolver.json`): one `primitives` set and three modifiers (`brand`, `theme`, `density`), each with two contexts and a default.
- Style Dictionary 5.8.0 reads DTCG 2025.10 color objects (`{ "colorSpace": "oklch", "components": [...] }`) and dimension objects (`{ "value": 40, "unit": "px" }`) natively. Its built-in `color/oklch` transform outputs `oklch(...)` for CSS, and `color/sketch` produces sRGB floats for Figma.
- All 8 permutations resolve with warnings treated as errors. For example, Brand B, dark, compact gives `color.action.primary.background` = violet 300 and `control.md.height` = 32px.
- Reference chains across axes resolve: semantic (theme) to brand slot (brand) to primitive (set). A shared control token (`control.md.radius`, density axis) aliases a brand token (`brand.radius.control`), which demonstrates the hypertoken group spanning axes.
- Outputs produced from one build: layered CSS, a typed TypeScript map of all permutations, resolved JSON per permutation, and a Figma variable payload with alias chains preserved.

### CSS: axes combine at runtime, verified in a browser

- The CSS is 8 small blocks, not 8 full copies of the token set: primitives on `:root`, one block per modifier context (`[data-brand="b"]`, `[data-density="compact"]`, with defaults also on `:root`), all inside `@layer datum.tokens`.
- Theme uses `light-dark()`: light and dark semantic values collapse into one declaration, and `[data-theme]` only sets `color-scheme`.
- Checked in Chromium (the Claude desktop browser pane) with computed styles: all 8 combinations produce the expected colors, heights (40px or 32px), radii (6px or 999px), and font sizes.
- Nested switching works. An element with only `data-brand="b"` inside a dark region renders brand B in dark mode. See the CSS finding below for why this needed a specific rule.

### Validation

- The completeness check fails, with file, field, expected value, and fix, when a token exists in one modifier context but not another (tested by deleting `brand.accent.400` from Brand B).
- Style Dictionary throws on a reference to a nonexistent token (tested with a typo in `theme/light.json`).

### Figma: component set with variants and variable bindings

- The Figma Console MCP connected to the open "Datum" file. `figma_execute` runs arbitrary Plugin API code, so the Figma generator can emit plugin code from spec plus tokens. That is what the spike does: `emit-figma-script.mjs` inlines the token build's payload and the Button bindings into `figma/build.template.js`.
- Created 4 variable collections (Primitives, Brand, Theme, Density) and 38 variables, including cross-collection alias chains. Verified in Figma: `color/action/primary/background` aliases `brand/accent/600`, which aliases `color/blue/600`, which resolves to the expected sRGB value.
- Created a `Button` component set with 8 variants (Emphasis: primary, secondary times State: default, hover, focus-visible, disabled). Each variant was produced from the layered bindings in `figma/button.spike.json`, resolved in the fixed order base, then variant, then state.
- Bound and verified on every variant: height, padding left and right, item spacing, all four corner radii, fill, stroke, and focus ring effect color on the container; font size and fill on the label. Added a `Label` text component property linked on every variant.
- Upsert by name works. Four consecutive runs kept the same collection, variable, and component IDs (for example component set `1:62`, variants `1:46` to `1:60`), with 0 created and 38 updated on each re-run. This matters because deleting and recreating nodes breaks every instance and binding that consumers have.
- Instances placed in frames with explicit variable modes resolve correctly.

### Figma mode switching (retest after plan upgrade)

The first run hit a plan limit (see finding 1 below). After the owner moved to a Figma Professional full seat on 2026-12-06, the unchanged generator script was run again:

- Every collection received its second mode in place (Brand: A, B; Theme: Light, Dark; Density: Comfortable, Compact). Collection, variable, and component IDs did not change, so a file can grow from single-mode to multi-mode without breaking bindings.
- The script reported no errors and no skipped modes.
- A "Mode matrix" frame shows all 8 combinations, each a frame with explicit modes for Brand, Theme, and Density containing Button instances. Checked per cell with `resolveForConsumer` and the rendered node values:

| Combination | Primary background | Radius | Height | Padding | Font size | Surface |
| --- | --- | --- | --- | --- | --- | --- |
| A, Light, Comfortable | #1c65c8 | 6 | 40 | 16 | 16 | #ffffff |
| A, Light, Compact | #1c65c8 | 6 | 32 | 12 | 14 | #ffffff |
| A, Dark, Comfortable | #91c3f6 | 6 | 40 | 16 | 16 | #0b0d12 |
| A, Dark, Compact | #91c3f6 | 6 | 32 | 12 | 14 | #0b0d12 |
| B, Light, Comfortable | #743bc3 | 999 | 40 | 16 | 16 | #ffffff |
| B, Light, Compact | #743bc3 | 999 | 32 | 12 | 14 | #ffffff |
| B, Dark, Comfortable | #c7aff5 | 999 | 40 | 16 | 16 | #0b0d12 |
| B, Dark, Compact | #c7aff5 | 999 | 32 | 12 | 14 | #0b0d12 |

These match the Style Dictionary build for the same permutations (for example blue 600, violet 300). The cross-axis alias from density to brand (`control/md/radius` to `brand/radius/control`) also switches correctly: compact Brand B buttons stay pill shaped.

## What did not work, or needs care

### 1. Figma plan limit on modes (resolved by upgrading)

On the first run every `addMode` call failed with `Limited to 1 modes only`, because the Datum file was on a plan that limits variable collections to a single mode. Moving to a Figma Professional seat fixed it (a probe collection accepted 5 modes). The brief's axis model needs 2 modes per collection for v1.

Two lessons remain for the generator: check plan capabilities in a preflight step before writing anything, and keep upsert by name so a run that failed partway can simply be repeated.

### 2. Style Dictionary does not implement the DTCG Resolver Module

The Resolver Module is stable in DTCG 2025.10, but Style Dictionary 5.8.0 has no resolver support. Style Dictionary issue #1590 tracks it as open, and an August 2026 maintainer thread only proposes a `resolver` config option. The spike adds a small adapter (`scripts/resolver.mjs`, about 100 lines, no dependencies) that:

- validates the document (version, at least 2 contexts per modifier, default exists, pointers resolve)
- returns the ordered source files for a set of inputs, which Style Dictionary merges
- enumerates permutations and maps each source file to its set or modifier context

Adapter limits: sources must be file references, inline tokens and `$ref` sibling overrides are rejected, and `resolutionOrder` items must be pointers to sets or modifiers. These are acceptable for Datum because we author the resolver document ourselves.

### 3. CSS custom properties are substituted where they are declared

A semantic token such as `--color-action-primary-background: light-dark(var(--brand-accent-600), ...)` declared only on `:root` is resolved at the root. A nested `data-brand="b"` then has no effect on it. A control experiment confirmed this: with semantic tokens on `:root` only, the nested brand B button rendered brand A blue with a 6px radius.

The build fixes this by re-declaring every token that references another axis on any element that sets an axis (`:root, [data-brand], [data-theme], [data-density]`). The rule depends on two conditions, which the build now checks:

- A token that differs per context must not reference another modifier axis. The build fails with an actionable message if one does.
- Theme differences in colors are expressed through `light-dark()`, so they count as one value. Non-color theme tokens fall back to `[data-theme]` blocks and must not reference other axes.

Consequence for authoring: per-context differences must live in the axis that varies. For example, theme chooses which brand slot a semantic uses (light uses `brand.accent.600`, dark uses `brand.accent.300`) for every brand. If one brand needs a different dark mapping, that brand adds a slot (such as `brand.accent.on-dark`) rather than the theme file branching on brand. This refines the brief's wording that "each brand maps those semantics to its own primitives": brands map slots to primitives, and the theme maps semantics to slots.

### 4. Smaller findings

- **Root `$description` collides.** A `$description` at the root of each token file is a token collision when Style Dictionary merges sets. File notes must go in docs or a README, not at the root of token files.
- **Style Dictionary errors are not agent-actionable by default.** A broken reference reports a count ("Some token references (3) could not be found") and the detail needs verbose logging. The `ds` CLI must catch these and reformat them as file, field, expected, and fix.
- **Bound paints keep their literal fallback color.** Figma exports of the main components showed the placeholder black used in `setBoundVariableForPaint` until the generator seeded each paint with the variable's resolved value (`resolveForConsumer`). Setting explicit modes on the component set also fixes the export, but would pin those modes on every instance, so seeding is the right fix.
- **`setBoundVariableForEffect` drops `spread`.** The returned effect has `spread: 0`, so the generator re-applies it. The focus ring renders (render bounds grow by 2px per side), but without an `outline-offset` equivalent it touches a same-colored edge and is hard to see. The spec-to-Figma mapping for focus rings needs a decision (for example a surface-colored inner spread plus an outer ring).
- **The Plugin API is not transactional.** The first run failed partway (at the mode step) and left partial state. Upsert by name made the re-run safe. The real generator should also run a capability preflight (such as checking whether extra modes are allowed) before writing anything.
- **Payload size.** The plugin code for one component plus 38 variables is about 17.7 KB, sent inline through `figma_execute`. This will grow with more components and should be chunked (variables first, then one call per component).
- **Changing a variable's type requires delete and recreate**, which breaks existing bindings. The generator should treat a type change as a breaking change, in line with the deprecation playbook.
- **Several Figma Console MCP server instances were running** (ports 9223 and 9225), so the bridge fell back to port 9224. It worked, but the generator should verify the connected file name before writing, as the MCP itself advises.
- **Figma colors are 8-bit sRGB.** `color/sketch` quantizes to 1/255 steps. OKLCH values outside sRGB are gamut mapped by Style Dictionary (colorjs.io). CSS keeps full OKLCH.
- **`npm audit`** reports moderate advisories in `glob` and `minimatch`, pulled in by Style Dictionary. They affect the build tool only, not shipped output. npm's suggested fix is a downgrade to 5.3.2, which would lose 2025.10 dimension and duration support. Recommendation: accept and monitor.

## Decision

1. Keep Style Dictionary (pin 5.8.0, Node 22 or later). Author the axes as a DTCG 2025.10 resolver document, and use a small in-repo adapter until Style Dictionary supports resolvers natively. Replace the adapter when that support ships.
2. Use layered, runtime-combined CSS: one block per set or modifier context, `light-dark()` for theme colors, and a re-declaration rule for cross-axis tokens. Add the completeness check and the cross-axis rule to `ds validate`.
3. Keep the Figma Console MCP. Build the Figma generator as emitted Plugin API code that upserts by name, seeds paint fallbacks, runs a capability preflight, and sends payloads in chunks.
4. Keep the brief's Figma axis model: one variable collection per axis, one mode per value. It is proven on the Professional plan for all 8 combinations.

## Alternatives considered

- **Terrazzo instead of Style Dictionary.** It has resolver support, but the brief fixed Style Dictionary as the tool, and the adapter is small. Reconsider only if the adapter grows or Style Dictionary's resolver work stalls.
- **Emit all 8 permutations as full CSS blocks** (`[data-brand="b"][data-theme="dark"][data-density="compact"]`). Simpler, but output grows as the product of axis sizes and loses `light-dark()`. Rejected.
- **Resolve everything at the root only.** Smaller CSS, but nested axis switching breaks, which Storybook decorators and side-by-side demos need. Rejected.
- **On a single-mode Figma plan, use one collection or file per brand and theme.** This loses frame-level mode switching, which is the point of the Figma axis model. Rejected.
- **Figma Console MCP token tools** (`figma_setup_design_tokens`, `figma_import_tokens`). They might suit simple cases, but custom plugin code gives control over upsert, aliases, and preflight. Revisit in milestone 6.

## Consequences and recommended plan changes

- **Figma plan:** the Datum file needs to stay on a plan that allows multiple variable modes (Professional or higher). Note this in the contribution docs, since anyone running `ds figma sync` against a single-mode file will hit the preflight error.
- **Not yet tested:** the brief's success criterion of one command updating CSS, Storybook, and Figma. The spike ran build, emit, and `figma_execute` as separate steps. Wiring them behind `ds` is milestone work.
- **Milestone 2 (tokens):** add the resolver adapter, the CSS layering and re-declaration rule, the completeness and cross-axis checks, and the authoring rules (no root `$description`; per-context differences live in the axis that varies). Record the axis model ADR with the slot versus semantic split described above.
- **Milestone 2 naming:** primitives and semantics both live under `color/...` in different Figma collections. That works, but designers see a `color` group in two collections. Decide whether primitives move to a separate prefix (for example `palette`).
- **CLI:** wrap Style Dictionary errors into the file, field, expected, and fix format.
- **Milestone 3 (spec schema):** define how a focus ring maps to Figma (offset ring), and confirm the layered bindings shape used in `figma/button.spike.json` (base, variants, states with `*` and per-variant keys, `null` to remove).
- **Milestone 6 (Figma):** idempotent upsert, preflight, chunked payloads, seeded fallbacks, connected-file check, and type changes treated as breaking.
- **ADR numbering:** this spike takes 001. The brief's "why spec-first" ADR becomes 002.

## Links

- Spike code: `/spike` (see `/spike/README.md`)
- DTCG Resolver Module 2025.10: https://www.designtokens.org/tr/2025.10/resolver/
- DTCG first stable release announcement: https://www.w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/
- Style Dictionary DTCG support status: https://styledictionary.com/info/dtcg/
- Style Dictionary issue #1590 (DTCG 2025.10 support, including resolvers): https://github.com/style-dictionary/style-dictionary/issues/1590
- Figma file: https://www.figma.com/design/g6fK6uaqb2IEpPHFTuo9Nf/Datum (page "Spike")
