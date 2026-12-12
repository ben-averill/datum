# ADR 014: Only props cross a component boundary, and foreground is the one value that carries into a child

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-07, by Ben Averill, in the milestone 3 review)
- Components: button, icon

## Context

Button contains Icons: one before the label, one after it, and a spinner while loading. Something has to say how a parent configures a child, and how the child gets the right color in every state of the parent.

Some facts were already fixed:

- **The brief** (Composition and Behavior): specs can reference other components and pass props to them. A parent passes props such as size or tone and never overrides the child's tokens; each component owns its own styling. It says this should be recorded in an ADR.
- **States cannot be passed as props.** hover, pressed, and focus-visible come from interaction (ADR 012), so a parent cannot tell its child "you are hovered".
- **Layered bindings** (ADR 012) bind properties of named anatomy parts.

## Decision

1. **A part can be another component**: `component: icon`, with the props it gets under `props`. The root part is listed first in the anatomy and contains the others.
2. **A component part takes no token bindings, in any layer.** The child owns its tokens, and the parent changes it only through props. `ds validate` rejects a binding on a component part and says to pass a prop instead.
3. **Color reaches a child one way: `foreground` carries into the parts inside a part**, child components included, unless they bind their own. Button binds `container.foreground` in each state, and its label and every icon follow it. Icon binds no color unless its `tone` is set, so by default it takes the color around it.
4. **Passed props are literals or whole-value placeholders.**
   - A literal must fit the child prop: a value of its type, an enum value the child accepts, or a glyph in the icon set (ADR 010).
   - `{prop}` passes a parent prop of the same type, and for an enum, every parent value must be one the child accepts.
   - There is no value mapping (a Button sm becoming an Icon md). Value names must match; a mapping can be added when a component needs one.
5. **Every prop the child requires is passed.** An optional parent prop that feeds a required child prop needs `when` on that part.
6. **`when: <prop>` makes a part optional.** The part is present when that boolean prop is true, or when that optional prop is set. `default: null` makes an enum, string, number, or icon prop optional and unset until used.
7. **No component contains itself**, directly or through other components. These checks run across specs, after each spec passes on its own (`cli/src/lib/composition.ts`).

## Alternatives considered

- **Parents override child tokens** (`icon-leading.foreground` bound in Button's states). It is direct, but every parent would then depend on the child's internals, and a change inside Icon could silently break every component that styles it. The brief rules it out.
- **Pass state to the child as props** (`hovered`, `pressed`). This turns interaction states into API, which the brief forbids. Every child would also need every parent's states.
- **Each child binds its own color from its parent's tokens** (Icon binding `color.action.primary.foreground`). The child would then know every parent, which inverts the dependency.
- **CSS-style inheritance of every property.** It is more general, but only color needs to carry. Inheriting sizes or typography would hide where a value comes from, and native platforms do not inherit that way.
- **Value mapping in `props`** (`size: { sm: md }`). More flexible, but nothing needs it yet, and matching names keep sizes aligned across components by design.

## Consequences

- **Easier:**
  - Icon can change its internals without touching Button.
  - Button's icons follow its label color through hover, pressed, and disabled with no extra bindings.
  - The resolved table (ADR 013) writes out each inherited foreground.
- **Harder:**
  - A child that must look different inside a parent needs a prop for it (Icon's `tone`), rather than a quick override.
  - Components that compose each other must share value names, such as sm, md, and lg.
- **Follow-up:** M4's React generator renders component parts as child components, passing their props, with color set by `currentColor`. M6 builds Figma instances with the same properties.

## Links

- [ADR 010: glyph names are an icon prop type](010-glyph-names-are-an-icon-prop-type.md), [ADR 012: layered bindings](012-layered-bindings-in-a-fixed-order.md), [ADR 013: the resolved table](013-specs-expand-into-a-resolved-table.md)
- [The brief](../product-brief.md), Composition and Behavior
- `cli/src/lib/composition.ts`, `specs/button/button.spec.yaml`, `specs/icon/icon.spec.yaml`, `specs/AGENTS.md`
