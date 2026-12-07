# specs/AGENTS.md

Component specs: one YAML file per component, the only place a component is authored. React, stories, Figma, and docs are generated from these by `ds`. The shape is `schema/spec.schema.json` (version 1); the reasoning is in [the spec schema proposal](../docs/proposals/m3-spec-schema.md). Samples that use every section are in `cli/test/fixtures/specs/`: a Button that composes an Icon.

## Rules

- **One folder per component**: `specs/<name>/<name>.spec.yaml`, with `name: <name>` inside. Names are lowercase words joined by hyphens, for the component and for every part, prop, and value.
- **Every spec names its `category`**, an id from `specs/categories.yaml` (actions, forms, navigation, feedback, data-display, media, layout). Categories group components by purpose, never by atomic level. Storybook lists each component under its category, so moving one is a change to that field alone; adding or reordering categories is an edit to `categories.yaml`.
- **Anatomy names the parts** (container, label, icon-leading). Every other section refers to parts by these names. List the root part first; the other parts sit inside it.
- **Props are the platform-neutral API**: `enum`, `boolean`, `string`, or `number`, each with a description and a default (or `required: true` and no default). `default: null` makes an enum, string, or number prop optional and unset until used, such as an icon name. No framework terms such as onClick, className, or children.
- **hover, pressed, and focus-visible are states, never props.** disabled and loading are states turned on by a boolean prop that says so (`state: disabled`). `states` lists the ones the component has; their precedence is fixed by the schema (hover, pressed, focus-visible, loading, disabled; later wins), so the order you list them in changes nothing.
- **Token bindings are layered** and resolve in a fixed order: `tokens.base`, then `tokens.variants.<prop>.<value>`, then `tokens.sizes.<value>` (values of the `size` prop), then `tokens.states.<state>`. Each layer names only the part properties it changes, as `<part>.<property>: <token path>`. The properties are a fixed, platform-neutral list in the schema (background, foreground, border-color, padding-inline, typography, and so on), and each takes one token type: color, dimension, or typography. A variant is keyed by an enum or boolean styling prop and its values; a prop that turns on a state binds under `tokens.states` instead.
- **One variant prop per part property.** Two variant props never set the same `<part>.<property>`, so the order between them never matters. When two props both shape a value, bind it once in `tokens.base` with a placeholder for each.
- **A value that follows a prop uses a placeholder**: `control.{size}.height`, or `color.action.{emphasis}.background-hover` in a state, so one state override serves every variant. Placeholders name enum props that always have a value (never `default: null`), and every value they take must name a token.
- **A part can be another component**: `component: icon`, with the props it gets under `props`. A value is a literal of the child prop's type, or `{prop}` to pass one of this component's props (the same type, and for an enum, only values the child accepts). Pass every prop the child requires.
- **Props only across that boundary.** A component part appears in no token layer: the child owns its tokens, and the parent changes it only through props. Color reaches it one way: `foreground` carries into the parts inside a part, child components included, unless they bind their own. So Button binds `container.foreground`, and its label and icons follow it in every state.
- **`when: <prop>` makes a part optional**: present when that boolean prop is true, or that optional prop is set. A part that passes an optional prop to a prop the child requires needs `when` on that prop.
- **`behavior` names what the component does**: `pattern`, a WAI-ARIA Authoring Practices pattern (button, link, dialog) or `none`, and the `events` it reports (press), each with the states that block it. Name the pattern, never a library: each platform's generator maps the pattern to its headless primitive.
- **`accessibility` holds the rules the generated tests verify**:
  - `role`: the ARIA role of the root part.
  - `name`: the string prop that labels the component. It is required on an interactive component. On a non-interactive one it may be optional, and when unset the component is decorative and hidden.
  - `keyboard`: the keys, and the event each fires.
  - `focus`: whether Tab reaches the component, and whether it keeps focus while disabled.
  - `states`: the ARIA attribute announcing each state a prop turns on (disabled: aria-disabled).
  - `contrast`: minimums, at least WCAG AA (4.5 text, 3 non-text).

  A tab stop needs the focus-visible state with `focus-ring-color` and `focus-ring-width` bound.
- **Bind semantic and shared-tier tokens** (`color.*`, `typography.*`, `space.*`, `border.*`, `radius.*`, `focus.*`, `icon.*`, `control.*`), never primitives or brand slots (`palette.*`, `dimension.*`, `font.*`, `brand.*`). Write paths bare, without braces.
- **Usage guidance is required once a spec is beta or stable**: `usage.do` and `usage.dont`, a few short items each. A draft may leave it out.

## After an edit

Run `npm run validate`, then `npm run progress` to regenerate the Storybook navigation. Each error names the file, line, field, what was expected, and the fix. The accessibility contract is checked for consistency: names, keys against events, focus treatment, and announced states. Composition is checked across specs: the child exists, passed props fit, required props are passed, `when` can be off, nothing binds a component part, and no component contains itself. Cross-references are checked last: every layer key names a prop, value, or listed state; every binding a part in the anatomy; every placeholder an enum prop with a value; and every token path, once each placeholder value is filled in, an existing semantic or shared-tier token of the property's type, with the nearest tokens suggested for a typo. The fully resolved combination table arrives with m3-expand.
