# Proposal: milestone 3, the spec format

- Date: 2026-12-07
- Status: Accepted (2026-12-07, by Ben Averill, as written, with all eight recommendations). `schema/spec.schema.json` already follows them. They are recorded in ADRs 012 to 016, which also cover what later M3 tasks changed (five prop types, 16 binding properties).
- Covers: the shape of a component spec, the decisions it needs from you, and what the rest of milestone 3 adds

Milestone 3 defines what a component spec is. A spec is one YAML file per component, validated against a versioned JSON Schema, and every generator from M4 on reads it. m3-schema built that schema and the `validate-specs` stage that checks every spec in `specs/` against it. The other M3 tasks fill in the rest: composition, accessibility contracts, category, cross-reference checks, the resolved table, and the Icon and Button specs.

## A spec, by example

This is the sample in `cli/test/fixtures/specs/button/button.spec.yaml`, shortened. The real Button spec is m3-button-spec.

```yaml
schema: 1
name: button
title: Button
description: Starts an action, such as saving a form or opening a dialog.
status: draft

anatomy:
  container: { description: The pressable surface that holds the other parts. }
  icon-leading: { description: An optional icon before the label. }
  label: { description: The visible text naming the action. }

props:
  emphasis: { type: enum, values: [primary, secondary], default: primary, description: ... }
  size: { type: enum, values: [sm, md, lg], default: md, description: ... }
  label: { type: string, required: true, description: ... }
  disabled: { type: boolean, default: false, state: disabled, description: ... }

states: [hover, pressed, focus-visible, disabled]

tokens:
  base:
    container:
      background: color.action.{emphasis}.background
      height: control.{size}.height
      radius: control.{size}.radius
    label:
      foreground: color.action.{emphasis}.foreground
      typography: typography.label.{size}
  variants:
    emphasis:
      secondary:
        container: { border-color: color.action.secondary.border, border-width: border.width.default }
  states:
    hover:
      container: { background: color.action.{emphasis}.background-hover }
    disabled:
      container: { background: color.action.disabled.background }
      label: { foreground: color.action.disabled.foreground }
```

The whole token section of the sample Button is 35 lines. The resolved table it expands to (m3-expand) has 2 emphases times 3 sizes times 6 states (rest plus five), each with every part's properties written out: 36 rows that nobody edits by hand.

## Decisions needed from you

Each has a recommendation. Approving this proposal as written accepts all of them.

1. **One folder per component, and a schema version in each file.** `specs/<name>/<name>.spec.yaml`, as the brief says, so generated outputs can mirror the name. Each spec starts with `schema: 1`, the major version of `spec.schema.json` it is written for. When the schema changes incompatibly, the version goes up and `ds validate` names every spec still on the old one. The field is `schema` rather than `version`, so `version` stays free for the component's own release version in M7.
2. **Four layers in a fixed order: base, variants, sizes, states.** This is the brief's order. `variants` is keyed by prop and value (`variants.emphasis.secondary`), `sizes` by the values of the `size` prop, and `states` by state name. Two different variant props may not set the same part property (for example, emphasis and tone both setting `container.background`). That rule means the order between variant props never matters, so every override still has exactly one result. Checking it comes with m3-errors.
3. **A value that follows a prop is written with a placeholder: `control.{size}.height`.** This is the one addition to the brief's model. Without it, the fixed order cannot express a state that depends on a variant: hover is `background-hover` of the primary color for a primary button and of the secondary color for a secondary one, but the state layer applies after the variant layer and knows nothing about it. With a placeholder, one hover override, `color.action.{emphasis}.background-hover`, serves every variant, and sizes need no layer at all when the control tier already has a token per size. The resolved table replaces each placeholder with the prop's value and checks that the token exists, so a misspelled or missing token still fails. The alternatives were nested overrides (`variants.emphasis.secondary.states.hover`) or conditions (`when: { emphasis: secondary }`). Both need a "more specific wins" rule that the brief's fixed order was meant to avoid, and both make the spec longer.
4. **A fixed, platform-neutral list of binding properties.** 15 names: background, foreground, border-color, border-width, radius, height, min-width, size, padding-inline, padding-block, gap, typography, and the focus ring's color, width, and offset. Each property takes one token type (color, dimension, or typography), which m3-errors checks. Names are logical (inline and block, not left and right), so the RTL support in M4 needs nothing from specs. A new property is a schema change, which keeps every generator able to handle every property it can be given.
5. **States are a fixed set with a fixed precedence.** hover, pressed, focus-visible, loading, and disabled, where a later state wins when several apply at runtime (a disabled button under the pointer shows disabled). Each name maps to one mechanism per platform, so the set is closed like the properties. The brief says loading is a state and not a prop. Something still has to turn it on, so loading works like disabled: a boolean prop that names the state it activates (`state: loading`), and the visual change is the state's. Recommend reading the brief's rule as "never a variant or a styling prop".
6. **Token paths are bare, and only semantic and control tokens are allowed.** A binding is `color.focus.ring`, not `{color.focus.ring}` as inside DTCG files, since every binding value is a token path and braces are kept for placeholders. A binding may name `color.*`, `typography.*`, `space.*`, `border.*`, `focus.*`, `icon.*`, and `control.*`, never `palette.*`, `dimension.*`, `font.*`, or `brand.*` (tokens/AGENTS.md already says components never use those). m3-errors checks both.
7. **Props have four types: enum, boolean, string, number.** Each has a description and either a default or `required: true`. Events and callbacks are not props in a spec; the behavior contract in m3-a11y names what the component does when pressed. A part's content (a label's text, an icon's name) is a string or enum prop for now; m3-composition decides how a part holds another component.
8. **Usage guidance is optional while draft, and required once beta or stable** (checked in m3-errors). `usage.do` and `usage.dont` are short lists.

## What m3-schema added

- `schema/spec.schema.json`: the format above. Prop rules depend on the prop's type: an enum needs values, only a boolean names a state, and a required prop has no default.
- `cli/src/stages/validate-specs.ts`: `ds validate` checks every spec against the schema, that each spec sits in its own folder, and that its name matches the folder. Errors use the existing shape (file, line, field, expected, fix). `pipeline.yaml` marks the `src-specs` and `validate-specs` stages implemented.
- `specs/AGENTS.md`: the authoring rules. `specs/` holds no spec yet; Icon and Button come in their own tasks.
- The shared-tier rule (ADR 005) counts a spec that names `control.{size}` as a user of `control`.

## The rest of milestone 3

1. **m3-composition:** a part can be another component (Button's icon-leading is an Icon), and the parent passes props such as size, never tokens.
2. **m3-a11y:** the behavior contract: the headless primitive a component wraps (the M4 choice between React Aria and Radix gets its ADR then), with the keyboard, focus, and ARIA rules the tests verify.
3. **m3-category:** category metadata that drives Storybook navigation.
4. **m3-errors:** cross-reference checks. These cover:
   - Parts, props, values, and placeholders a binding names exist.
   - Tokens exist and are of the right type.
   - No primitive or brand tokens.
   - The variant-prop conflict rule.
   - Every state in `tokens.states` is listed in `states`.
   - A state named by a prop is listed.
   - Usage guidance is present on beta and stable specs.
5. **m3-expand:** the resolved table of every combination, written as data for validation, Figma, and docs.
6. **m3-icon-spec and m3-button-spec,** then **m3-adrs**: layered overrides (with decisions 2 to 5 here) and props across boundaries.
