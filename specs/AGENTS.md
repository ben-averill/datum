# specs/AGENTS.md

Component specs: one YAML file per component, the only place a component is authored. React, stories, Figma, and docs are generated from these by `ds`. The shape is `schema/spec.schema.json` (version 1); the reasoning is in [the spec schema proposal](../docs/proposals/m3-spec-schema.md). A sample that uses every section is `cli/test/fixtures/specs/button/button.spec.yaml`.

## Rules

- **One folder per component**: `specs/<name>/<name>.spec.yaml`, with `name: <name>` inside. Names are lowercase words joined by hyphens, for the component and for every part, prop, and value.
- **Anatomy names the parts** (container, label, icon-leading). Every other section refers to parts by these names. List the root part first.
- **Props are the platform-neutral API**: `enum`, `boolean`, `string`, or `number`, each with a description and a default (or `required: true` and no default). No framework terms such as onClick, className, or children.
- **hover, pressed, and focus-visible are states, never props.** disabled and loading are states turned on by a boolean prop that says so (`state: disabled`). `states` lists the ones the component has; their precedence is fixed by the schema (hover, pressed, focus-visible, loading, disabled; later wins), so the order you list them in changes nothing.
- **Token bindings are layered** and resolve in a fixed order: `tokens.base`, then `tokens.variants.<prop>.<value>`, then `tokens.sizes.<value>` (values of the `size` prop), then `tokens.states.<state>`. Each layer names only the part properties it changes, as `<part>.<property>: <token path>`. The properties are a fixed, platform-neutral list in the schema (background, foreground, border-color, padding-inline, typography, and so on).
- **A value that follows a prop uses a placeholder**: `control.{size}.height`, or `color.action.{emphasis}.background-hover` in a state, so one state override serves every variant. Placeholders name enum props.
- **Bind semantic and control tokens** (`color.*`, `typography.*`, `space.*`, `control.*`), never `palette.*`, `dimension.*`, `font.*`, or `brand.*`. Write paths bare, without braces.

## After an edit

Run `npm run validate`. Each error names the file, line, field, what was expected, and the fix. Checks that the parts, props, and tokens a binding names exist arrive with m3-errors; the fully resolved combination table arrives with m3-expand.
