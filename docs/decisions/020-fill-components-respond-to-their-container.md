# ADR 020: Components that fill their parent respond to its width, through a containers layer keyed by a shared token scale

- Date: 2026-12-11
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-11, by Ben Averill, approving docs/proposals/m4-container.md as written)

## Context

The brief asks for container queries for component-level responsiveness in milestone 4. The spec schema had no place for them: ADR 012 fixed four layers (base, variants, sizes, states), none depending on available space. The proposal `docs/proposals/m4-container.md` weighed what Brad Frost, Nathan Curtis, TJ Pitre, and the wider field say. The owner chose it because the specs are the source of truth, so the contract comes before the first component that uses it.

Three facts about CSS, checked in the browser, constrain the design:

- **A container cannot size to its content.** With `container-type: inline-size`, a button shrank from 120px to its 36px of padding; a block that fills its parent kept its width.
- **A container query cannot read a custom property.** `@container (min-width: var(--bp))` never matches; a literal width does.
- **A container cannot restyle itself from its own query.** Only the elements inside it respond.

## Decision

1. **A spec says how wide it is**: an optional top-level `width`, `hug` (the default, sized by its content) or `fill` (takes its parent's width), the words of Figma's auto layout. Only a `fill` spec may have container layers, and only it becomes a container. Icon and Button stay `hug`.
2. **Breakpoints are one shared scale of tokens**: `container.sm`, `container.md`, and `container.lg`, semantic dimension tokens in `tokens/semantic/base.json` (placeholders: 320, 512, and 768px, written as 20rem, 32rem, and 48rem). Each must take the same value in every brand, theme, and density, and `ds validate` fails when one does not, because the generator writes the value into the CSS.
3. **Containers are a fifth layer, between sizes and states**: `tokens.containers.<step>`, where each step is a `container.*` token. The resolution order is base, variants, sizes, containers, states. A step applies at its width and wider, so steps are listed from the narrowest up, and states still win at every width. A container layer binds only parts inside the root, since the root is the container.
4. **The resolved table gains a container axis** (ADR 013): a spec with container layers lists `containers`, starting with `none` (narrower than the first step), and each row names the step it is at. A spec without them has no container field, so its table does not change.
5. **The React generator** names the root a container (`container: datum-<name> / inline-size`) and writes each step as `@container datum-<name> (min-width: <value>)`, with the token named in a comment. Rules keep the `:where()` scoping of ADR 018, so source order still decides which layer wins. Native generators read a step as "at least this wide" (`ViewThatFits` or `GeometryReader` in SwiftUI, `BoxWithConstraints` in Compose).
6. **m4-container builds and tests this on a fixture spec**; Button and Icon do not change. The first real use is the first `fill` component, in a later milestone.

## Alternatives considered

- **Breakpoints chosen per component** (Frost's "components manage their own breakpoints"). Each would fit its content exactly, but every one would be an untracked number outside the tokens, which Datum's rule that every value is a token forbids; docs and Figma could not show shared steps.
- **Let any component be a container.** A hugging component collapses when it becomes one, so Button would break.
- **Wrap the root in an extra element so the root can respond too.** It adds markup to every responsive component and moves the ref off the element users expect.
- **Wait for the first `fill` component** (Frost's "prove it in a product first"). The first Card would shape the schema, but the schema would then change under a component in review; the specs are the contract, so it is settled first.
- **Use CSS custom properties for breakpoints.** Container queries cannot read them.

## Consequences

- **Easier:**
  - A `fill` component adapts in any grid, sidebar, or column without the app writing media queries.
  - Every breakpoint is a token, shown in the token explorer and, later, in Figma.
- **Harder:**
  - A component may switch at a step close to, not exactly at, its ideal width.
  - A container layer cannot change the root's own bindings, and it cannot switch a layout (such as stacking parts), which is not a token value.
- **Follow-up:**
  - The first `fill` component (Card or Banner) uses it; a layout property in the schema is decided then if it needs one.
  - m4-stories shows container steps for any `fill` component; milestone 6 shows them in Figma as a variant property.
  - Storybook docs pages style every `div` with an unlayered `font-size`, which beats the `datum.components` layer; m4-stories renders generated components inside Storybook's `sb-unstyled` class (found while checking this in the browser).

## Links

- [Proposal: container queries](../proposals/m4-container.md)
- [ADR 012: layered bindings](012-layered-bindings-in-a-fixed-order.md) (amended), [ADR 013: the resolved table](013-specs-expand-into-a-resolved-table.md), [ADR 018: generated React](018-generated-react-is-typescript-source-from-a-template-per-component.md)
- [The brief](../product-brief.md), Spec Schema Decisions and the modern CSS checklist
- `schema/spec.schema.json`, `cli/src/lib/references.ts`, `cli/src/lib/expand.ts`, `cli/src/lib/tokens/containers.ts`, `generators/react/css.ts`, `tokens/semantic/base.json`
