# ADR 047: The role can sit on an inner part, invalid is a state, and a text field's parts stay a flat list

- Date: 2027-01-01
- Author: claude-code, for Ben Averill
- Status: Proposed (the owner accepts it by merging the pull request that adds it)
- Components: text-field

## Context

Milestone 8 adds a draft Text field to test what adding a component costs ([the proposal](../proposals/m8-first-exploration-round.md), decision 3). The spec format was shaped by Button, and a text field broke four of its assumptions:

- the role list had no `textbox`;
- the role was always the root's, but a text field's belongs to its input, while the label, help, and error sit outside it;
- no state meant invalid;
- parts are a flat list inside the root, so nothing can sit inside the input's border.

Two smaller ones followed. Nothing in a spec could say that the help and error are read with the input. And "interactive" was decided by `behavior.pattern`, which is `none` for a text field, since the Authoring Practices has no pattern for one.

## Decision

- **`accessibility.part` names the part that plays the role**, when it is not the root. Role, name, focus, and announced states then apply to that part. The recipe draws it (ADR 046), so it is not a component, is always there, and shares no string prop's name.
- **`accessibility.described-by` lists the text parts read after the name**, each while it is shown. **`accessibility.announced` lists those announced when they appear**, without moving focus: a field is best checked when the person leaves it, and by then an error tied to the input alone is never heard (WCAG 4.1.3).
- **`invalid` is a state**, turned on by a boolean prop, after focus-visible and before loading in precedence. It is announced with `aria-invalid`. The message comes as a string prop with `required-with: invalid`, as Button's loading label does (ADR 029), shown by a text part that is in both lists. `ds validate` requires it, so an error is never color alone.
- **`textbox` is a role, and an interactive one** although its pattern is `none`. It needs a required name that is always shown, and a tab stop. The focus ring of any component must be on the part that takes focus.
- **Parts stay a flat list.** Text field has no icons inside its input. Nesting waits for a component that cannot be described without it.
- **Nothing but the app checks the value.** The field reports `change` and `blur`, and the app sets `invalid`, so the person sees one message rather than the browser's and the app's.
- **No placeholder and no password type.** A placeholder disappears on typing, so formats and examples go in the description. A password input has no textbox role and needs a way to show what was typed, so it is its own component.
- **Text with no background behind it is checked against every surface**, as borders and focus rings already were.
- **`color.border.danger` is a new semantic token**, for the edge of a control whose value is invalid. `color.text.danger` has the wrong role, and checkboxes and selects will need the same edge. It declares 3:1 against all three surfaces, and `color.text.danger` now declares the sunken surface too, since an error message sits directly on the page.
- **The `control` tier is no longer provisional.** Text field is its second user (ADR 005).

## Alternatives considered

- **Role on the root, with the label and messages left to a separate Field component.** Several systems do this. It makes the accessible wiring the job of whoever assembles the parts, and it is two components to test one idea.
- **An `inside: <part>` field, for icons in the input.** It is useful, and the closest a spec has come to markup, which the experiment counts as a failure. One optional icon does not justify it.
- **Invalid whenever an error message is set.** One prop instead of two, but the schema's states are turned on by booleans, and it would differ from Button's loading.
- **A `text-field` pattern.** `pattern` names Authoring Practices patterns, and this is not one.
- **`color.text.muted` for the description.** It reaches only 4.48:1 on the sunken surface in the light theme, short of 4.5. The description uses the default text color and is set apart by its place outside the box, and by size at md and lg.

## Consequences

- Checkbox, switch, radio, and select can use `part`, `described-by`, and `invalid` as they are.
- The renderers do not read the new fields yet, and generation fails on a spec that uses one with an existing recipe. `ds generate` skips Text field and names it until m8-text-field adds a `textbox` recipe. That recipe must put the focus ring on the inner part, where today's state selectors look at the root.
- The docs pages do not show the new fields yet; they will when Text field has a page.
- Adding a state changes the `precedence` list in every resolved table, though no component's bindings.
- `required` is announced but not shown, and no rule can tell whether the app says it in the label. The invalid border differs from the resting one mostly by hue (1.08:1 in the dark theme), so the message carries the state.
- `control.<size>.font-size` is still bound by nothing, since both controls take their text from typography tokens. Removing it is a separate change.

## Links

- [ADR 046](046-one-renderer-and-a-recipe-per-role-in-place-of-component-templates.md), [ADR 029](029-a-prop-can-be-required-with-a-boolean-prop.md), [ADR 005](005-shared-control-tier.md)
- `specs/text-field/text-field.spec.yaml`, `schema/spec.schema.json`, `cli/src/lib/accessibility.ts`
