# ADR 018: Generated React is committed TypeScript source, from a template per component with props and styles from its spec

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-11, by Ben Averill, in the milestone 4 review, with the industry practice noted below). Decision 3, a template per component, amended by [ADR 046](046-one-renderer-and-a-recipe-per-role-in-place-of-component-templates.md)

## Context

ADR 017 chose React Aria Components and generated CSS on its data attributes. Building the first component, Icon, needed answers to what ADR 017 left open: what the generator writes, in what form, how much of it comes from the spec, and how its CSS keeps the spec's layer order.

Some facts were already fixed:

- **The brief** lists `ds generate [component]` and `/packages/react` (generated, do not edit) in milestone 4, and the pipeline already declared the `generate-react` stage and the `out-react` output.
- **Generated packages are committed and drift-checked** (ADRs 008 and 013).
- **Layers resolve in a fixed order** (base, variants, sizes, states by precedence), and one variant prop sets each part property (ADR 012).
- **A spec says what a component is, not how a platform draws it** (ADRs 002 and 015): drawing a glyph's SVG elements, or arranging a spinner over a label, is not in the spec.

## Decision

1. **`ds generate [component]` writes `packages/react/`**, committed with a `GENERATED.md`, and `ds generate --check` in CI fails on drift. A component name writes only that component's folder.
2. **The package is TypeScript source** (`.tsx`, `.ts`, `.css`), with its own `package.json` (`@datum/react`, React 19 as a peer) and `tsconfig.json`; `npm run typecheck` checks it. Consumers import `src/index.ts` and `src/styles.css` through a bundler. Compiling to JavaScript waits for publishing (M7).
3. **Each component has a template in `generators/react/`** for what a spec cannot say: its markup and behavior. Everything a spec does say is generated from it: the props interface (names in camelCase, types, optionality, defaults, descriptions), the destructured defaults, and every styled value. A template names the props it reads, and generation fails if the spec stops declaring one. A spec without a template is skipped and named, not failed, so a spec can land before its code.
4. **Token layers become CSS in the spec's resolution order, with every condition inside `:where()`.** A variant, a size, a placeholder's value, and a state each become an attribute condition on the root (`.datum-button:where([data-emphasis='secondary'][data-hovered])`), and a part inside the root is scoped by it. Every rule for one part then has the same specificity, so the later layer wins by source order, as it does in the spec and its resolved table. A template may add layout mechanics (display, alignment) before the token rules, but no design values.
5. **Each component's stylesheet wraps its rules in `@layer datum.components`**, and `src/styles.css` declares `@layer datum.tokens, datum.components` before importing them, so components always follow tokens in the cascade.

## Alternatives considered

- **Generate whole components from the spec, with no templates.** The schema would need a markup language for every arrangement (a spinner over hidden content, a glyph's SVG elements), which is a platform's concern and would break the spec's neutrality.
- **Hand-written components that read the spec at runtime.** Less generated code, but the spec's YAML would ship to consumers, and a pull request would not show what a spec change does to the code.
- **Compiled JavaScript with type declarations.** Ready to publish, but nothing consumes the package outside this repo yet, and a build step would add a dependency; source is simpler to review until M7.
- **Plain attribute selectors without `:where()`.** A rule with more conditions would outrank a later layer (a hover rule that fills a placeholder would beat the disabled rule), so the CSS could disagree with the resolved table.
- **One stylesheet imported by each component file.** It loads styles with the component, but a CSS import in a `.tsx` file needs a bundler to typecheck and run, and it hides the cascade layer order in each file.

## Consequences

- **Easier:**
  - A spec change shows its effect on the React code in the same pull request.
  - The props and their documentation never drift from the spec.
  - The CSS and the resolved table agree on which layer wins.
- **Harder:**
  - Each new component needs a template before it has code.
  - Consumers need a bundler that compiles TypeScript until the package is compiled for publishing.
- **Follow-up:**
  - m4-button adds the Button template on React Aria's `Button`, with `react-aria-components` as the package's first dependency.
  - m4-stories generates stories from the same specs.
  - M7 compiles the package for publishing.

## Industry practice

Checked for the milestone 4 review (2026-12-11).

- **Generating components from a spec into a hand-written template is unusual.** Generating tokens is standard (Style Dictionary), and Mitosis compiles one component source to several frameworks, but no well-known system generates props, defaults, and styles from a spec into a template. This is Datum's premise (ADR 002), so it stands, and the portfolio case study should say it is a departure.
- **Committing generated output has precedent.** Material Web commits its generated token Sass, each file headed as generated and not to be edited.
- **`:where()` and cascade layers are common and growing.** React Spectrum 2 uses cascade layers so the last matching condition wins without specificity fights, and warns that unlayered global CSS beats it (as Storybook's docs pages did, ADR 020). Tailwind 4 declares its layers up front; Pico and Open Props use `:where()` for flat specificity. Spectrum CSS uses neither.
- **TypeScript source inside a monorepo** is what Turborepo calls a just-in-time package. Its listed costs (consumers transpile, no build cache) are why compiling waits for publishing in M7, which fits its advice.

## Links

- [ADR 017: React Aria Components](017-generated-react-builds-on-react-aria-components.md), [ADR 012: layered bindings](012-layered-bindings-in-a-fixed-order.md), [ADR 013: the resolved table](013-specs-expand-into-a-resolved-table.md), [ADR 008: token outputs](008-token-outputs.md)
- [The brief](../product-brief.md), Composition and Behavior, and the CLI list
- `generators/react/`, `cli/src/stages/generate-react.ts`, `cli/src/commands/generate.ts`, `packages/react/GENERATED.md`
