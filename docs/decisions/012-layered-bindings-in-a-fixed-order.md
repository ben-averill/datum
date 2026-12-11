# ADR 012: Specs bind tokens in four layers resolved in a fixed order, with placeholders for values that follow a prop

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-07, by Ben Averill, in the milestone 3 review). Amended by ADR 020 (2026-12-11), which adds a containers layer between sizes and states.

## Context

A component's look is a token binding for every part and property, in every combination of its props and states. Written out in full, the sample Button alone has 36 combinations of 5 parts. Each duplicated entry is one more place to drift.

Some facts were already fixed:

- **The brief** (Spec Schema Decisions) asks for layered overrides: a base binding per part, then overrides only where something changes. It fixes the resolution order as base, then variant, then size, then state, so each override has exactly one result. It says this should be recorded in an ADR.
- **States are not props** (the brief): hover, pressed, focus-visible, and loading are states; disabled is a prop that turns on a state.
- **Specs are platform neutral** (the brief): no React terms, so native generators can read them.
- **Components bind semantic tokens** (ADR 004), plus the shared control tier (ADR 005). Never primitives or brand slots.
- **The owner accepted the spec format proposal** (`docs/proposals/m3-spec-schema.md`) as written, with all eight recommendations. m3-errors then built the checks it promised.

## Decision

1. **Four layers, applied in a fixed order:**
   - `tokens.base`
   - `tokens.variants.<prop>.<value>`
   - `tokens.sizes.<value>` (values of the `size` prop)
   - `tokens.states.<state>`

   Each layer names only the `<part>.<property>` bindings it changes. A later layer replaces an earlier one, property by property.
2. **A value that follows a prop uses a placeholder**, such as `control.{size}.height` or `color.action.{emphasis}.background-hover`. One state override then serves every variant, and sizes need no layer when the control tier already has a token per size. This is the one addition to the brief's model.
   - A placeholder names an enum prop that always has a value (never `default: null`).
   - Every value it takes must fill in to an existing token.
3. **One variant prop per part property.** Two variant props never set the same `<part>.<property>`, so the order between variant props never matters. When two props both shape a value, it is bound once in `base` with a placeholder for each.
4. **States are a closed set with a fixed precedence:** hover, pressed, focus-visible, loading, disabled. When several apply at once, a later state wins (a disabled button under the pointer shows disabled).
   - A spec lists the states it has.
   - loading and disabled are turned on by a boolean prop that names the state (`state: disabled`), never by a variant or a styling prop.
5. **Binding properties are a closed, platform-neutral list of 16**, each taking one token type:
   - color: background, foreground, border-color, focus-ring-color
   - dimension: border-width, radius, height, min-width, size, stroke-width (ADR 011), padding-inline, padding-block, gap, focus-ring-width, focus-ring-offset
   - typography: typography

   Names are logical (inline and block, never left and right), so right-to-left layouts need nothing from specs. Adding a property is a schema change.
6. **Bindings are bare token paths, checked against the resolved tokens.** A binding is written `color.focus.ring`, without braces, since braces mark placeholders. Validation checks that each path, once its placeholders are filled in, has the property's type and is bindable:
   - Bindable tiers are semantic and shared.
   - A token's tier comes from the resolver layer that defines it (`cli/src/lib/tokens/tiers.ts`), not from a list of path prefixes, so a new semantic group is bindable without a code change.
   - A misspelled path gets the nearest bindable tokens as suggestions.
7. **Every reference is checked** (`cli/src/lib/references.ts`):
   - Each layer key names a real prop, a value of it, or a listed state.
   - Each binding names a part in the anatomy.
   - Each placeholder names an enum prop with a value.

## Alternatives considered

- **Every combination written out.** Simple to read one entry at a time, but a token rename touches dozens of lines, and nothing shows which values are deliberate exceptions. The resolved table (ADR 013) gives this view as generated output instead.
- **Nested overrides** (`variants.emphasis.secondary.states.hover`) **or conditions** (`when: { emphasis: secondary }`). Either expresses a state that depends on a variant, but both need a "more specific wins" rule, which the brief's fixed order exists to avoid. Both also make the spec longer than a placeholder does.
- **Variant props applied in declaration order.** It would allow two props to set one property, but the result would depend on the order of keys in a YAML file, which nobody reads as meaningful.
- **An open property list,** taking any CSS property. It is quicker to extend, but every generator (React, Swift, Figma) would have to handle whatever a spec names, and CSS names would leak into platform-neutral specs.
- **Bindable tokens by path prefix** (`color.*`, `control.*`). It worked for the first specs, but adding a semantic group would mean editing the check. The resolver already records each token's tier.

## Consequences

- **Easier:**
  - The sample Button's bindings fit in about 35 lines.
  - A hover color is written once for every emphasis.
  - A wrong part, prop, value, state, or token fails `ds validate` at its line, with the fix.
- **Harder:**
  - A reader must apply the layers in their head to see a final value. ADR 013's resolved table removes that need.
  - A value that depends on two props needs a token per combination, named so that placeholders can reach it.
- **Follow-up:**
  - M4's React generator reads the layered spec directly, since its layers map onto base styles, variant styles, and state styles.
  - A new property or state needs a schema change and generator support (any milestone).

## Links

- [Proposal: the spec format](../proposals/m3-spec-schema.md), decisions 2 to 6
- [ADR 004: axis model](004-axis-model.md), [ADR 005: shared control tier](005-shared-control-tier.md), [ADR 011: icon stroke width](011-icon-strokes-keep-one-width.md), [ADR 013: the resolved table](013-specs-expand-into-a-resolved-table.md)
- [The brief](../product-brief.md), Spec Schema Decisions
- `schema/spec.schema.json`, `cli/src/lib/references.ts`, `cli/src/lib/tokens/tiers.ts`, `specs/AGENTS.md`
