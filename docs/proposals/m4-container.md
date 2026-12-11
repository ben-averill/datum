# Proposal: milestone 4, container queries

- Date: 2026-12-11
- Status: Accepted (2026-12-11, by Ben Averill, as written, with all four recommendations). Recorded in ADR 020.
- Covers: how a spec says a component adapts to the space its parent gives it, how that reaches CSS and other platforms, and what m4-container builds

The brief asks for "container queries for component-level responsiveness" in milestone 4, and lists them with cascade layers and `light-dark()` as modern CSS output. It does not say which components respond, what they respond to, or how a spec declares it. The spec schema has no place for it yet: ADR 012 fixes four layers (base, variants, sizes, states), and nothing in them depends on available space.

## What the people we follow say

- **Brad Frost** has argued for container queries since 2015, as the way a component manages its own breakpoints. In his 2022 post on layout and grid, design system developers build "fully fluid, container query-powered components" so product teams can drop them into any grid, sidebar, or main column. His example is a component that switches to a horizontal layout when its container has room.
- **Nathan Curtis** puts responsiveness in the spec. His component specification guide gives responsiveness, sizing, and touch targets their own subsections. His component API work lists element-by-element width, fluidity, and responsive breakpoints among what a component defines, and his documentation components show each state across device profiles. Responsive behavior is part of the contract, not something left to the CSS.
- **TJ Pitre** has not written about container queries that I could find. His AI-ready design system work asks for explicit, machine-readable component contracts. That argues for a spec that says whether a component fills its parent, rather than a generator that guesses.
- **The wider field** agrees on a split: media queries for page layout, container queries inside components. It disagrees on breakpoints. Some argue each component should choose its own widths. Systems with breakpoint tokens (Helsinki, Primer, Mozilla Protocol) keep one shared scale. The DTCG format has no breakpoint or container type, so these are dimension tokens. Native platforms have the same idea: SwiftUI's `ViewThatFits` and Compose's `BoxWithConstraints` let a view respond to the space it is given, while size classes stay at the window level. I found no confirmation in Figma's own docs that Figma supports container queries; its breakpoints are page-level (Figma Sites) or modes chosen by hand.

## What CSS allows, checked in the browser

Three facts decide the design. Each was checked in Storybook on a scratch page (removed):

| Fact | What happened |
| --- | --- |
| A container cannot size to its content | A button with `container-type: inline-size` shrank from 120px to 36px, its padding alone. A block that fills its parent kept its full 320px. |
| A query cannot read a token's custom property | `@container (min-width: var(--bp))` never matched; `@container (min-width: 200px)` did. |
| A container cannot restyle itself from its own query | A rule on the container's own element never applied; the same query on a part inside it did. |

So only components that fill their parent can be containers, the generator must write each breakpoint's value into the CSS, and only the parts inside the root can respond.

## Decisions needed from you

Each has a recommendation. Approving this proposal as written accepts all of them.

1. **Only components that fill their parent respond to it.** A spec gains an optional top-level `width`: `hug` (the default: sized by its content, like Button) or `fill` (takes its parent's width, like a future Card or Banner). Hug and fill are the words Figma's auto layout already uses. Only a `fill` spec may have container layers, and only it becomes a container. Icon and Button stay `hug` and get none: a container queried by a hugging Button would collapse it, and full width is a separate choice for a later prop, not something the button decides from its parent.
2. **Breakpoints come from one shared scale of tokens.** New dimension tokens `container.sm`, `container.md`, and `container.lg` (placeholders, such as 20rem, 32rem, and 48rem) in rem, so the steps move with the reader's text size. They take the same value in every brand, theme, and density, and `ds validate` fails if one does not, because the generator writes the value into the CSS. A shared scale keeps every value a token, lets docs and Figma show the same steps, and stops one-off widths. The cost is that a component may switch at a width that is close to, not exactly, its ideal.
3. **Containers are a new layer, between sizes and states.** The resolution order becomes base, variants, sizes, containers (from `sm` up, each applying at its width and above), then states, so a hover or disabled color still wins at every width. A container layer binds only parts inside the root, and validation says why when one binds the root. ADR 012 gets amended, and the resolved table (ADR 013) gains the container step as one more combination axis.
4. **m4-container builds the capability, tested on a fixture.** The schema, validation, tokens, resolved table, and generator support container layers now, tested with a sample `fill` spec in `cli/test/fixtures/specs`, as the Icon and Button templates were tested. Button and Icon do not change. The first real use is the first `fill` component (Card or Banner) in a later milestone. Adding a Card spec now would go beyond milestone 4's scope (Icon and Button).

## What the generator does with it

```yaml
# a future fill component
width: fill
tokens:
  base:
    body:
      padding-inline: space.md
      typography: typography.body.sm
  containers:
    md:
      body:
        padding-inline: space.xl
        typography: typography.body.md
```

```css
@layer datum.components {
  .datum-card { container: datum-card / inline-size; }
  .datum-card .datum-card-body { padding-inline: var(--space-md); ... }
  /* container.md: 32rem */
  @container datum-card (min-width: 32rem) {
    .datum-card .datum-card-body { padding-inline: var(--space-xl); ... }
  }
}
```

Each container rule keeps the `:where()` scoping from ADR 018, so source order still decides which layer wins. Container layers change token bindings (space, type, size). Switching a layout, such as stacking parts at narrow widths, is not a token value; it would need a layout property in the schema, decided with the first component that needs it. A named container (`datum-card`) means a part always answers to its own component, even inside another container. Native generators read "at least this wide" the same way: `ViewThatFits` or `GeometryReader` in SwiftUI, and `BoxWithConstraints` in Compose. Milestone 6 can show the steps in Figma as a variant property.

## If you approve

ADR 020 records these four decisions and amends ADR 012, the brief's spec and CSS sections cite it, and m4-container builds decision 4. If you would rather have the container layer wait for the first `fill` component, m4-container can stop at the ADR and the tokens, and m4-stories comes next.

## Sources

- Brad Frost, [Layout and Grid in Design Systems](https://bradfrost.com/blog/post/layout-grid-in-design-systems/), [On Container Queries](https://bradfrost.com/blog/post/on-container-queries/), and [Atomic Design, chapter 3](https://atomicdesign.bradfrost.com/chapter-3/)
- Nathan Curtis, [Component Specifications](https://medium.com/eightshapes-llc/component-specifications-1492ca4c94c), [Crafting Component API, Together](https://medium.com/eightshapes-llc/crafting-ui-component-api-together-81946d140371), and [Design System Doc Components](https://medium.com/eightshapes-llc/design-system-doc-components-8c0b027322f8)
- TJ Pitre, [Anatomy of an AI-Ready Design System](https://southleft.substack.com/p/anatomy-of-an-ai-ready-design-system)
- Breakpoint tokens: [Helsinki Design System](https://hds.hel.fi/foundation/design-tokens/breakpoints/), [Primer Primitives](https://deepwiki.com/primer/primitives/2.3-typography-and-size-tokens), [Mozilla Protocol](https://protocol.mozilla.org/docs/fundamentals/design-tokens)
- Native: Apple, [ViewThatFits](https://developer.apple.com/documentation/swiftui/viewthatfits); [Compose BoxWithConstraints](https://www.valueof.io/blog/compose-boxwithconstraints-boxwithconstraintsscope)
- Figma, [breakpoints in Figma Sites](https://help.figma.com/hc/en-us/articles/35895705647127-Figma-Sites-collection-Breakpoints-fundamentals-blocks-and-preview-your-site) and [modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables)
