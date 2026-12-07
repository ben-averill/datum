# ADR 013: Each spec expands into a resolved table that validation, Figma, and docs read

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-07, by Ben Averill, in the milestone 3 review)

## Context

Layered bindings (ADR 012) keep specs short, but a final value is spread across up to four layers and a placeholder. Questions like "what is the secondary large button's background on hover" or "does every label pass contrast" need the layers applied.

Some facts were already fixed:

- **The brief** (Spec Schema Decisions): the generator expands the layered spec into a fully resolved table of every combination. Humans and agents edit the layered spec; validation, Figma generation, and docs use the table. It says this should be recorded in an ADR.
- **Contrast minimums** are declared per spec in `accessibility.contrast`, at least WCAG AA (ADR 015), and token pairs are already gated in the token source (ADR 007).
- **Composition** (ADR 014): a part may be another component that gets props, and `foreground` carries from a part into the parts inside it.
- **Generated output is committed and drift-checked** like `packages/tokens/` (ADR 008).

## Decision

1. **`ds build` writes each valid spec's table to `packages/specs/<name>.json`**, committed and checked for drift in CI by `ds build --check`. A spec that fails validation is not expanded.
2. **Rows vary the props the token layers depend on.** These are the table's dimensions:
   - enum props that key a variant or fill a placeholder (in a token path or a prop passed to a child)
   - `size`, when sizes are bound
   - boolean styling props that key a variant

   String, number, and icon props never change a binding, so they never multiply rows. A prop that turns on a state becomes a state row instead.
3. **Each row is one combination in one state:** rest, or one state the spec lists. Rows never combine states. The table carries the precedence (ADR 012), so a consumer merges the rows of states that apply together, property by property, with the later state winning. The sample Button has 36 rows (2 emphases, 3 sizes, 6 states) instead of 6 times 2^5 state combinations.
4. **Each part property records its token and the layer that set it** (`base`, `variants.<prop>.<value>`, `sizes.<value>`, or `states.<state>`). A part that binds no foreground takes the root part's, marked `inherited: <root>`, so the table states what a reader would otherwise infer from composition.
5. **A component part lists the component and the props it gets in that row**, with placeholders for dimension props filled in. A runtime prop such as `{icon-leading}` stays a placeholder.
6. **Contrast is checked on the table, in every brand, theme, and density.** Each part's foreground is checked against its own background, or else the root part's.
   - Text parts (those binding typography) use the text minimum.
   - Child components and parts binding a size use the non-text minimum.
   - A part with no background in that chain sits on whatever surface holds the component, which the token gate covers (ADR 007).
   - A failing token pair is reported once, naming the rows and permutations where it fails and the layers to change.
7. **Disabled rows are exempt from contrast**, as WCAG 2.2 allows for inactive components.
8. **Figma generation (m6), docs, and the manifest (m7) read the tables.** React (m4) reads the layered spec, whose layers map onto its styles. `pipeline.yaml` routes those generators through the `out-specs` output.

## Alternatives considered

- **Expand in memory only, never write the table.** That saves a package, but a pull request would not show which combinations a spec or token change moved, and Figma and docs generators would each re-implement expansion.
- **A row per combination of states** (hover and focus-visible together, and so on). That is exact, but rows grow exponentially with states, and the fixed precedence already defines every merge.
- **Leave inherited foreground implicit.** The table would be smaller, but contrast checking and Figma would both have to re-derive composition, and a reader could not see where an icon's color comes from.
- **Check contrast on disabled rows too.** It is stricter, but it would push disabled colors toward full contrast, which makes a disabled control look enabled. WCAG exempts it for that reason.
- **Check contrast only at the token level** (ADR 007's gate). That gate checks pairs that are declared, but only the table knows which foreground actually sits on which background in each state.

## Consequences

- **Easier:**
  - Every final value is a lookup.
  - Contrast failures name the rows, permutations, and layers involved.
  - Figma variants and docs tables can be generated from data that has already been checked.
  - A pull request shows its effect row by row in `packages/specs/`.
- **Harder:**
  - Tables grow with every dimension (each new enum value multiplies the rows).
  - Consumers must apply the precedence themselves to combine states.
  - The table format has a version (`version: 1`) that generators depend on.
- **Follow-up:** m6 builds Figma variants from the rows. m7's docs and manifest read the tables. A change to the table shape bumps its version.

## Links

- [ADR 007: OKLCH scales and contrast](007-oklch-scales-and-contrast.md), [ADR 008: token outputs](008-token-outputs.md), [ADR 012: layered bindings](012-layered-bindings-in-a-fixed-order.md), [ADR 014: props across boundaries](014-only-props-cross-a-component-boundary.md), [ADR 015: behavior and accessibility contracts](015-behavior-names-a-pattern-and-accessibility-is-testable.md)
- [The brief](../product-brief.md), Spec Schema Decisions
- `cli/src/lib/expand.ts`, `cli/src/lib/spec-contrast.ts`, `cli/src/stages/expand-specs.ts`, `packages/specs/GENERATED.md`
