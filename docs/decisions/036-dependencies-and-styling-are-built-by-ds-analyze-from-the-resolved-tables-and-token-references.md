# ADR 036: Dependencies and Styling are built by ds analyze from the resolved tables and token references, with a blast radius that names only what a change rewrites

- Date: 2026-12-28
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-28, by Ben Averill, merging PR 69)

## Context

The owner approved two analysis pages for milestone 7 (docs/proposals/m6-analysis-and-authoring-log.md):
- **Dependencies:** what each component places, binds, and generates, and the blast radius of a change to a token or a component.
- **Styling:** each component's bindings by property and tier, an index from each token to the parts that bind it, and the tokens nothing binds.

The proposal fixed the shape:
- **Data:** `ds analyze` writes it into the gitignored `storybook/.generated/analysis.json`.
- **Drawing:** hand-written React on Datum tokens, with no new dependency.
- **Props page:** waits for more components.

ADR 035 added `ds analyze` for the pipeline diagram and left a follow-up: the token and component blast radius in the change scenarios.

The facts this decision works from:
- **Resolved tables:** `packages/specs/<name>.json` already resolves every row to a token per part property, with the layer that set it.
- **Token data:** `packages/tokens/explorer.json` already gives each token's tier and its alias chain in each permutation. It drops a composite's references: `typography.label.sm` shows no chain, although it references a font size, a line height, a weight, a family, and a letter spacing.
- **What a token value change rewrites,** found by changing `palette.blue`'s hue and running `ds sync`:
  - the token outputs;
  - the Figma variables chunk and the Figma manifest;
  - the docs of the one component that binds a token it reaches.
  Button's CSS, React, stories, resolved table, and Figma component chunk name tokens rather than values, so they stayed the same.
- **What a component change rewrites,** found by editing Icon's description: only Icon's own files. Button, which places Icon, was unchanged.

## Decision

1. **`ds analyze` also builds the dependency data,** in `cli/src/lib/dependencies.ts`. The module has no file access, so Storybook imports the same functions.
   - Inputs:
     - the specs;
     - the resolved tables in `packages/specs/`;
     - the token data in `packages/tokens/explorer.json`;
     - each token's references read from the files in `tokens/` (composite fields included, across every set and modifier context);
     - the generated files under `packages/` and `stories/`.
   - Each component lists:
     - the components it places, with the parts that are them;
     - the components that place it;
     - the glyphs it always passes, and its icon props (which take any glyph);
     - each part property's tokens, with how many rows bind each and the spec layers that set them;
     - the tokens each row binds;
     - its generated files.
   - Each token lists:
     - its tier;
     - the tokens it references and those that reference it;
     - the source files that define it;
     - the component parts that bind it.
2. **`pipeline.yaml` gains two edges,** from the token package and the resolved tables to `analyze`. A token or spec edit now reruns `ds analyze` after `ds build` and `ds generate`, so the pages never show a stale table.
3. **Blast radius** (`blastRadius`, run by the CLI's tests and in the browser):
   - **A token:**
     - it reaches every token that references it, at any depth;
     - it reaches each component with a row binding any of them, counted in rows;
     - it rewrites the token outputs, the Figma variables chunk, the Figma manifest, and those components' docs.
   - **A component:** it can rewrite each of its own generated files.
   - **Placers:** each component that places a reached component is listed as reached through its instances, without its files. A placer's files change only when an edit reaches what it passes (a renamed prop), which `ds sync` shows when it runs.
   - **Several picks are one change,** so rows are counted once.
4. **Change scenarios:** each scenario also carries the blast radius of its example paths: the tokens a token file defines, and the component a spec describes. Architecture / Pipeline shows it as "Components it changes", for scenarios and for any picked file.
5. **Pages:**
   - **Architecture / Dependencies** shows a component between what it depends on and what depends on it, as three cards, with a table of every token it binds and each token's references down to a literal.
   - **Architecture / Styling** shows counts, each component's bindings by part, property, tier, and layer, and an index of every semantic and shared token, filterable to those no component binds.
   - Both pages and the pipeline page pass axe in the light theme that docs pages use.

## Alternatives considered

- **Use the explorer's alias chains.** They miss every composite's references, so a font change would reach no typography token and no label.
- **Resolve the tokens again in `ds analyze` with Style Dictionary.** It is slower on every save, and the build already resolved them. Reading direct references from the source gives the full graph across contexts in one pass.
- **List every generated file of a reached component.** It is easier to compute, but it was wrong in both experiments above: it would claim a palette change rewrites Button's CSS and React.
- **Draw the dependencies as an SVG graph.** With two components, the graph is one edge. Three cards and a table say the same thing, read as text, and need no layout. A graph can come back when patterns place several components.
- **Write the data into a committed file.** That adds a drift check for data only Storybook reads. Like the rest of `analysis.json`, it is rebuilt by every `ds sync`.

## Consequences

- **Easier:**
  - Before editing a token, anyone can see which components and rows it reaches and which files will change.
  - The spec-reviewer can read `ds analyze --json` for consistency with the other specs.
  - Styling shows, for every token, what the provisional shared-tier warning shows only for `control`: today 41 of 90 bindable tokens are bound by nothing and referenced by nothing. This is a list to look at when simplifying the token set.
- **Harder:**
  - The analysis now depends on the build's outputs being current. `ds sync` keeps that order, but `ds analyze` run alone after a hand edit to a token shows the last build.
  - The analyze snapshot is larger, since it holds each row's tokens.
- **Follow-up:**
  - The Props page, once more components exist.
  - A dependency graph drawing, once patterns place several components.
  - m7-deprecation can use the blast radius to list what a removal breaks.

## Links

- Proposal: [docs/proposals/m6-analysis-and-authoring-log.md](../proposals/m6-analysis-and-authoring-log.md)
- ADR 035, `ds analyze` and the pipeline diagram: [035-the-pipeline-diagram-is-drawn-from-pipeline-yaml-by-ds-analyze-with-state-from-ds-sync-runs.md](035-the-pipeline-diagram-is-drawn-from-pipeline-yaml-by-ds-analyze-with-state-from-ds-sync-runs.md)
- ADR 013, resolved tables: [013-specs-expand-into-a-resolved-table.md](013-specs-expand-into-a-resolved-table.md)
- The brief: Storybook's Architecture section, Living Pipeline Diagram
- Files:
  - `cli/src/lib/dependencies.ts`, `cli/src/lib/analysis.ts`, `cli/src/stages/analyze.ts`;
  - `storybook/blocks/analysis.tsx`, `storybook/blocks/analysis.css`, `storybook/blocks/pipeline.tsx`;
  - `storybook/pages/Architecture/Dependencies.mdx`, `storybook/pages/Architecture/Styling.mdx`;
  - `pipeline.yaml` (the analyze edges).
