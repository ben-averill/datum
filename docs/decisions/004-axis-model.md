# ADR 004: Brand, theme, and density are independent axes, and components stay brand-agnostic

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-06, by Ben Averill, approving the milestone 2 proposal, decision 9)

## Context

The brief asks for multiple brands from the start. Brand, theme (light, dark), and density are independent axes that combine, for example brand B, dark, compact. Components reference semantic tokens only and never know which brand or theme they render in. The brief asks for an ADR on the axis model and on why components stay brand-agnostic.

The spike (ADR 001) proved the axes as a DTCG 2025.10 resolver document built by Style Dictionary through a small adapter. It also found that a CSS custom property is substituted where it is declared, so a token declared only on `:root` ignores a nested `data-brand`. It refined the brief's "each brand maps those semantics to its own primitives": brands map slots to primitives, and the theme maps semantics to slots.

Milestone 2 built the real token source in `tokens/` on this model and wrote four outputs from it (CSS, TypeScript, Figma variables, Swift).

## Decision

1. **Sets and modifiers.** `tokens/resolver.json` is a DTCG 2025.10 resolver document with two sets merged first:
   - `primitives`: palette, dimension, and font.
   - `semantic`: tokens whose authored value no axis changes, such as typography composites and icon sizes.

   Three modifiers follow, each with two contexts and a default:
   - `brand`: a, b
   - `theme`: light, dark
   - `density`: comfortable, compact

   Every permutation (8 today) is resolved, built, and checked.
2. **Tiers per axis.**
   - Brand files hold brand slots (`brand.accent.*`, `brand.radius.*`, `brand.font.family.*`) that point at primitives.
   - Theme files map semantic colors to brand slots.
   - Density files hold spacing, the text steps, and the shared control tier.
   - Components reference only semantic and shared-tier tokens: never `palette.*`, `dimension.*`, or `brand.*`.
3. **A difference lives in the axis that varies.** A token whose value differs between contexts of one modifier may not reference another modifier's tokens, directly or through a set token. If one brand needs a different dark color, it adds a brand slot (for example `brand.accent.on-dark`) instead of the theme branching on brand. Theme colors are the exception, because the CSS folds light and dark into one `light-dark()` value.
4. **Completeness.** Every context of a modifier defines the same token names, and a token in a set is never redefined in a modifier. `ds validate` fails on a token missing from any context, which is the brief's guard against combination explosion.
5. **Runtime combination in CSS.**
   - Each set and each modifier context is one block inside `@layer datum.tokens`, switched by `data-brand`, `data-theme`, and `data-density` at any depth.
   - Every token that depends on an axis, even transitively through another token, is re-declared on `:root, [data-brand], [data-theme], [data-density]`, so nested regions work in any order.
   - A per-context token that reaches another axis through a set token is a build error, because the re-declaration could not keep it right.

### Where milestone 2 differs from the proposal

- **The `semantic` set is new.** The proposal had no set for semantic tokens that no axis changes. Typography composites and icon sizes reference brand families and density steps but are the same everywhere as written, so they live once in `semantic/base.json` instead of being copied into every density file.
- **Re-declaration is transitive.** ADR 001 re-declared tokens that referenced another axis directly. Milestone 2 found that `icon.size.md` (set) reaches density through `type.md.leading`, so the rule now follows the whole reference chain. The build error in decision 5 is the check on it.

## Alternatives considered

- **Brand-aware components** (a component that reads the brand and picks values). Brand logic leaks into every component and every platform generator, and a third brand means editing components. Rejected by the brief's principle that the semantic layer is the contract.
- **A theme that branches on brand** (dark mapping per brand inside the theme files). The per-context CSS block for dark would depend on the brand and break when brand and theme are set on different elements. A brand slot keeps the difference in the axis that varies.
- **Full CSS blocks per permutation** (`[data-brand="b"][data-theme="dark"][data-density="compact"]`). Output grows as the product of axis sizes, loses `light-dark()`, and cannot nest axes on different elements. Rejected in ADR 001.
- **Re-declaring every token on every axis selector.** Simple and always correct, but it multiplies the CSS by four for tokens that never vary. Re-declaring only axis-dependent tokens keeps the file small.
- **Separate token files per permutation** (no resolver). Eight copies of the semantic layer drift. The resolver document keeps one file per context.

## Consequences

- Adding a brand means adding one brand file with the same slot names; no semantic, component, or generator change.
- Adding a third axis value (for example a high-contrast theme) means one file per new context, and the completeness check names every token it still needs.
- Authors must learn one rule (a difference lives in the axis that varies); `tokens/AGENTS.md` states it, and the build error names the token, the axis it reaches, and the fix.
- Every output generator handles the modifiers generically, so outputs do not hard-code brand, theme, or density names.
- Style Dictionary still lacks resolver support, so the adapter in `cli/src/lib/tokens/resolver.ts` stays until it ships (ADR 001).
- Milestone 4 generated stories get a brand, theme, and density toolbar that only sets data attributes, as the token explorer does today.

## Links

- [ADR 001](001-spike-findings.md): spike findings, CSS finding 3, and the slot versus semantic split
- [Milestone 2 proposal](../proposals/m2-token-pipeline.md): decision 9
- [Product brief](../product-brief.md): Multi-Brand Theming, Layer 1: Tokens
- [tokens/AGENTS.md](../../tokens/AGENTS.md): the layer table and authoring rules
- `cli/src/lib/tokens/resolver.ts`, `cli/src/lib/tokens/axes.ts`, `cli/src/lib/tokens/css.ts`
