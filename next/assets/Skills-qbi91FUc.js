import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{i as t}from"./iframe-CMToU4tU.js";import{O as n,k as r,o as i,s as a,u as o}from"./blocks-r1SeoBU_.js";import"./status-Bhvk02nP.js";import"./analysis-C0h6eDkr.js";import"./manifest-CWtBCWgc.js";var s;function c(){return(c=e((()=>{s=`---
name: datum-buttons
description: Choose and write Datum buttons, deciding button or link, primary or secondary emphasis, size, icons, loading or disabled, and submit. Use when adding, reviewing, or changing an action in a UI built with Datum.
license: MIT
---

# Choose the right Datum button

Decide in this order. Each step names where the fact lives; read [references/button.md](references/button.md) for the full API, every state, and the accessibility contract, and [references/manifest.json](references/manifest.json) for the props in brief.

## 1. Button or link

- Going somewhere (another page, a URL, a section of this page) is a link, not a button. Use the app's link element.
- Doing something (save, send, open a dialog, delete) is a button.

## 2. Emphasis: one primary per view

- \`<Button emphasis="primary" label="Save" />\` (the default) is for the action most people take next. Use one per view: a page, a dialog, or a form.
- \`<Button emphasis="secondary" label="Cancel" />\` is for the actions beside it.
- Two actions of equal weight are both secondary. Never make every button primary.
- A destructive action is still primary or secondary by how likely it is. Datum has no danger emphasis yet; say what happens in the label (Delete project), and confirm it when it cannot be undone.

## 3. Label

- \`label\` is required and is also the accessible name. Name the action with a verb, in a word or two: Save, Send invite, Delete.
- Write the label as the action, not the outcome or an instruction: Save, not Saved or Click to save.
- A button never has an icon without a label. If there is no room for text, the design needs another component, which Datum does not have yet.

## 4. Size

Match the controls around it: \`<Button size="sm" label="Edit" />\` in a dense table row, \`size="md"\` (the default) in forms, \`size="lg"\` for a page's main call to action. Buttons in one row share a size.

## 5. Icons

- \`iconLeading\` reinforces what the action does: \`<Button iconLeading="plus" label="Add item" />\`.
- \`iconTrailing\` shows where it goes next: \`<Button emphasis="secondary" iconTrailing="arrow-right" label="Continue" />\`.
- Put icons only on the buttons in a group they make easier to tell apart, not on every one.
- Icon names come from the manifest's \`icons\`. Some mirror in right-to-left layouts; Datum does that for you.

## 6. Loading, not disabled, while the action runs

- While the action runs, set \`loading\` with a \`loadingLabel\` naming it in progress: \`<Button loading loadingLabel="Saving" label="Save" />\`. The button keeps its width, blocks a second press, and is announced as Saving.
- Set \`disabled\` only when the action is not available, and say nearby what would make it available. A disabled button leaves the tab order.
- Results the user must hear (saved, failed) go in a live region on the page. The button is announced only while it has focus.

## 7. Submit

The button that sends a form is \`<Button type="submit" label="Send" />\`, so Enter in a field sends it too. Every other button in a form keeps the default \`type="button"\`.

## 8. Handle the press

Use \`onPress\`, not \`onClick\`: \`<Button label="Save" onPress={save} />\`. It fires for pointer, touch, Enter, and Space, and not while the button is disabled or loading.

## Check

- At most one primary button per view.
- Every button has a verb label; none goes to another page.
- Long-running actions show loading with a loading label, rather than disabling.
- The form's sending button is \`type="submit"\`.
`})))()}var l;function u(){return(u=e((()=>{l=`---
name: datum-review
description: Review UI code built with the Datum design system against each component's usage guidance, its accessibility contract, and DESIGN.md's rules, reporting each finding as must, should, or consider with a fix. Use when asked to review, audit, or check a screen, component, or pull request that uses Datum.
license: MIT
---

# Review UI built with Datum

Read the code under review, then check it against the references, never against memory. Report only what you can point at in the code you read, with its file and line.

- [references/manifest.json](references/manifest.json): each component's props and values, its \`usage\` do and don't lists, and its \`accessibility\` contract (role, accessible name, keyboard, focus, announced states, contrast).
- [references/button.md](references/button.md) and [references/icon.md](references/icon.md): each component's full page.
- [references/DESIGN.md](references/DESIGN.md): the rules under Do's and Don'ts, and the token roles.

## Checklist

Go through each in order, for every Datum component the code uses.

1. **The API exists.** Each prop and value is in the manifest, for example \`emphasis\` is primary or secondary. A prop the component does not declare is a must.
2. **Usage.** Each item in the component's \`usage.do\` and \`usage.dont\`. For Button: one primary per view, a verb label, loading rather than disabled while an action runs, \`type="submit"\` on the form's sending button, and no button that goes to another page.
3. **Accessible name.** The prop the contract names gives every instance a name: Button's \`label\`, and Icon's \`label\` when the icon stands alone. An icon beside text that repeats it has no label.
4. **Keyboard and focus.** Nothing removes a Datum component from the tab order or overrides its focus ring. Custom elements wrapping one do not swallow Enter or Space.
5. **Announcements.** A result the user must hear (saved, failed) is in a live region, since a button is announced only while focused.
6. **Tokens, not values.** The app's own CSS uses the CSS variables of semantic and shared tokens (the manifest's \`tokens\`, each with its \`cssVar\`), never a hex color, a raw length for spacing, or a primitive variable. A hard-coded color breaks the dark theme and the second brand.
7. **Contrast.** Text the app places on a Datum surface uses a text role (\`--color-text-default\`, \`--color-text-muted\`), which Datum checks at 4.5:1 in every brand and theme. A custom pairing needs its own check.
8. **Axes.** Theme and brand are set with \`data-theme\` and \`data-brand\`, not with separate stylesheets or class names, and a nested region sets its own.

## Findings

Report each finding as:

- **Severity:**
  - **must**: breaks the API, an accessibility contract, or a MUST rule in DESIGN.md;
  - **should**: goes against a usage item or a SHOULD rule;
  - **consider**: a judgment call, with the reason.
- **Where:** the file and line you read.
- **What:** the rule it breaks, quoting the usage item or rule.
- **Fix:** the change, as code.

End with a one-line verdict: ready, ready after the must findings, or needs another pass. Say which checklist items you could not check, such as contrast on a background set at runtime.
`})))()}var d;function f(){return(f=e((()=>{d=`---
name: datum-setup
description: Set up the Datum design system in a React project, with its tokens and component styles, its brand, theme, and density, and its design context. Use when adding Datum to a project, when Datum components render unstyled, or when switching a brand, theme, or density.
license: MIT
---

# Set up Datum

Datum is a small, spec-driven design system for React. Its components and tokens are generated from YAML specs and DTCG tokens, so every fact about them is in this skill's references. Look facts up there; never guess a prop, value, or token.

- [references/manifest.json](references/manifest.json): every component (props, parts, states, accessibility, usage), every token a component may bind, and the icons. Read this first.
- [references/DESIGN.md](references/DESIGN.md): the default brand's values, component recipes, and rules.
- [references/button.md](references/button.md) and [references/icon.md](references/icon.md): each component's full page.

## 1. Install the packages

Datum ships each release as a GitHub Release, not on npm: install its packages from their tarballs. Use the version in the manifest's \`release\` field (the version these references describe) for \`<version>\`:

\`\`\`sh
npm install \\
  https://github.com/ben-averill/datum/releases/download/v<version>/datum-tokens-<version>.tgz \\
  https://github.com/ben-averill/datum/releases/download/v<version>/datum-react-<version>.tgz
\`\`\`

Add \`datum-icons-<version>.tgz\` only to read the glyph data itself; the React package already draws its icons. React 19 is a peer dependency. Every release, with its changes, is listed at https://github.com/ben-averill/datum/releases. Read the docs for the version you install, not the latest: each release's Storybook and Markdown docs are at https://ben-averill.github.io/datum/v<version>/, with its own \`llms.txt\`.

## 2. Load the styles, tokens first

Datum's CSS comes in two files, imported once at the app's entry, in this order:

1. The tokens: \`@datum/tokens/css/datum.css\`. It declares every token as a CSS variable, in the \`datum.tokens\` layer.
2. The components: \`@datum/react/styles.css\`, in the \`datum.components\` layer.

\`\`\`tsx
import '@datum/tokens/css/datum.css';
import '@datum/react/styles.css';
import { Button } from '@datum/react';

<Button label="Save" />
\`\`\`

The two cascade layers keep Datum below the app's own unlayered CSS, so an app style wins without \`!important\`. If components render unstyled, one of the two files is missing or the order is reversed.

## 3. Choose a brand, theme, and density

Three attributes choose the values, on \`html\` or on any element:

| Attribute | Values | Default |
| --- | --- | --- |
| \`data-brand\` | a, b | a |
| \`data-theme\` | light, dark | light |
| \`data-density\` | comfortable, compact | comfortable |

- With none set, the defaults apply.
- They nest in any order: a \`data-theme="dark"\` panel inside a light page is dark, whatever else is set.
- The brands are placeholders. A fork of Datum replaces their values in its tokens and keeps the attributes.

Follow the user's system theme by setting \`data-theme\` from \`prefers-color-scheme\`, and keep their choice if the app lets them pick.

## 4. Style the app's own UI with Datum's tokens

For layout and the app's own elements, use the CSS variables of the tokens a component may bind: the semantic and shared tiers, listed under \`tokens\` in the manifest, each with its \`cssVar\`. They change with the brand, theme, and density.

\`\`\`css
.panel {
  background: var(--color-surface-raised);
  color: var(--color-text-default);
  padding: var(--space-md);
  border-radius: var(--radius-md);
  font: var(--typography-body-md);
  letter-spacing: var(--typography-body-md-letter-spacing);
}
\`\`\`

- Text on a surface: \`--color-text-default\`, or \`--color-text-muted\` for secondary text.
- Never use a primitive (such as a raw palette step or \`--dimension-size-8\`): those do not follow the axes, and Datum's tiers keep them out of components.
- A typography token is a \`font\` shorthand; set its letter spacing from the matching \`-letter-spacing\` variable.

## 5. Give the agent the design context

Copy [references/DESIGN.md](references/DESIGN.md) to the project's root as \`DESIGN.md\` when the project uses the default brand, so agents writing UI read its values and rules. For brand b, use Datum's \`packages/design/b/DESIGN.md\` instead.

## Check

- A Button renders with the primary background and its focus ring shows on Tab.
- Setting \`data-theme="dark"\` on \`html\` switches every Datum surface.
- No Datum CSS variable in the app's CSS is a primitive.
`})))()}var p;function m(){return(m=e((()=>{p="# Generated: do not edit\n\nEvery file here is copied by `ds generate` from Datum's generated docs, for the `datum-buttons` skill that links\nit (ADR 040). Links to the other files here stay local; any other link points at the file in the repository.\nChange the source, the spec, the tokens, or the generator, then run `npm run generate`; never edit these by hand.\n\n- `button.md`: from `packages/docs/button.md`\n- `manifest.json`: from `packages/manifest/manifest.json`\n"})))()}var h;function g(){return(g=e((()=>{h="<!-- Generated by ds generate from specs/button/button.spec.yaml (generators/docs/). Do not edit: change the spec or the generator, then run npm run generate. -->\n\n# Button\n\nStarts an action, such as saving a form or opening a dialog.\n\nStatus: draft. Category: Actions.\n\n```tsx\nimport { Button } from '@datum/react';\n\n<Button label=\"Save\" />\n```\n\n## Usage\n\nDo:\n\n- Name the action with a verb, such as Save or Delete, in a word or two.\n- Use one primary button per view, for the action most people take next; make the others secondary.\n- Show loading while the action runs, rather than disabling the button.\n- Write the loading label as the action in progress, such as Saving or Sending.\n- When a form submits from a field, announce its progress or result in a live region; the button is announced only while it has focus.\n- Use submit for the button that sends a form, so Enter in a field sends it too.\n\nDon't:\n\n- Use a button to go to another page; use a link.\n- Disable a button without saying nearby what would enable it.\n- Put an icon on every button in a group; save icons for the ones they make easier to tell apart.\n\n## Anatomy\n\n| Part | What it is | Component | Shown when |\n| --- | --- | --- | --- |\n| `container` | The pressable surface that holds the other parts. The icons and label sit in a row in reading order; the spinner sits over them. |  | always |\n| `icon-leading` | An optional icon before the label. | Icon | `iconLeading` |\n| `label` | The visible text naming the action. It stays on one line while there is room, and wraps when the text is enlarged or space runs out, so the button grows taller rather than clipping it. |  | always |\n| `icon-trailing` | An optional icon after the label. | Icon | `iconTrailing` |\n| `spinner` | Shows that the action is in progress, centered over the icons and label, which stay in place but hidden so the button keeps its width. With a loading label, the spinner is named by it and the hidden content leaves the accessible name, so the button is announced by what is happening (Saving). If a platform cannot require the loading label and it is missing, the spinner is decorative and the name stays the label. Animated by each platform; it reduces to a still glyph when the reader asks for reduced motion. | Icon | `loading` |\n\n## Props\n\n| Prop | Type | Default | Required | Description |\n| --- | --- | --- | --- | --- |\n| `emphasis` | `'primary' \\| 'secondary'` | `primary` |  | How much attention the button draws. Use one primary button per view; secondary for the actions beside it. |\n| `size` | `'sm' \\| 'md' \\| 'lg'` | `md` |  | How large the button is, from its minimum height and padding to its text and icons. Match the size of the controls around it. |\n| `label` | `string` |  | yes | The text naming the action, a verb such as Save. It is also the accessible name. |\n| `iconLeading` | `IconName` |  |  | A glyph to show before the label, reinforcing what the action does. |\n| `iconTrailing` | `IconName` |  |  | A glyph to show after the label, such as a chevron for an action that opens something. |\n| `disabled` | `boolean` | `false` |  | Prevents the action and shows the disabled state. A disabled button leaves the tab order, as a native disabled button does; say nearby what would enable it. |\n| `loading` | `boolean` | `false` |  | Shows that the action is in progress, with a spinner over the hidden content. The button keeps its width and focus, and ignores presses meanwhile; a loading submit button does not submit its form again, by press or by Enter in a field. |\n| `loadingLabel` | `string` |  | with `loading` | What is happening while loading, such as Saving, in the same language as the label. Required whenever loading may be true. It becomes the button's accessible name while loading, so a screen reader announces it when loading starts and the label when it ends, while the button has focus. When loading starts elsewhere, such as Enter in a form field, the app announces progress or the result in a live region. |\n| `type` | `'button' \\| 'submit'` | `button` |  | What pressing it does inside a form. button runs only its own action; submit submits the form it is in, as Enter in a field also does. |\n\n### Events\n\n| Event | Description | Not fired while |\n| --- | --- | --- |\n| `onPress` | The user activated the button, by pointer, touch, Enter, or Space. | disabled, loading |\n\n## States\n\nBesides rest: hover, pressed, focus-visible, loading, disabled. A later state wins where several apply.\n\n## Tokens\n\nEach layer sets bindings over the ones before it.\n\n| Layer | Part | Property | Token |\n| --- | --- | --- | --- |\n| Base | `container` | background | `color.action.{emphasis}.background` |\n| Base | `container` | foreground | `color.action.{emphasis}.foreground` |\n| Base | `container` | min-height | `control.{size}.height` |\n| Base | `container` | padding-inline | `control.{size}.padding-inline` |\n| Base | `container` | padding-block | `control.{size}.padding-block` |\n| Base | `container` | gap | `control.{size}.gap` |\n| Base | `container` | radius | `control.{size}.radius` |\n| Base | `label` | typography | `typography.label.{size}` |\n| emphasis: secondary | `container` | border-color | `color.action.secondary.border` |\n| emphasis: secondary | `container` | border-width | `border.width.default` |\n| hover state | `container` | background | `color.action.{emphasis}.background-hover` |\n| pressed state | `container` | background | `color.action.{emphasis}.background-active` |\n| focus-visible state | `container` | focus-ring-color | `color.focus.ring` |\n| focus-visible state | `container` | focus-ring-width | `focus.ring.width` |\n| focus-visible state | `container` | focus-ring-offset | `focus.ring.offset` |\n| disabled state | `container` | background | `color.action.disabled.background` |\n| disabled state | `container` | border-color | `color.action.disabled.border` |\n| disabled state | `container` | foreground | `color.action.disabled.foreground` |\n\nValues at the defaults (brand a, theme light, density comfortable). Every row and permutation is in the JSON beside this file.\n\n| Token | Tier | Value | Changes with |\n| --- | --- | --- | --- |\n| `border.width.default` | semantic | 1px |  |\n| `color.action.disabled.background` | semantic | oklch(0.9300 0.0036 260.00) (#e6e8ea) | theme |\n| `color.action.disabled.border` | semantic | oklch(0.8700 0.0066 260.00) (#d2d4d9) | theme |\n| `color.action.disabled.foreground` | semantic | oklch(0.7000 0.0108 260.00) (#9a9fa5) | theme |\n| `color.action.primary.background` | semantic | oklch(0.5200 0.1700 256.00) (#0e66c8) | brand, theme |\n| `color.action.primary.background-active` | semantic | oklch(0.3400 0.1161 256.00) (#003672) | brand, theme |\n| `color.action.primary.background-hover` | semantic | oklch(0.4400 0.1502 256.00) (#0050a3) | brand, theme |\n| `color.action.primary.foreground` | semantic | oklch(1.0000 0.0000 0.00) (#fff) | theme |\n| `color.action.secondary.background` | semantic | oklch(1.0000 0.0000 0.00) (#fff) | theme |\n| `color.action.secondary.background-active` | semantic | oklch(0.9300 0.0036 260.00) (#e6e8ea) | theme |\n| `color.action.secondary.background-hover` | semantic | oklch(0.9700 0.0018 260.00) (#f4f5f6) | theme |\n| `color.action.secondary.border` | semantic | oklch(0.5200 0.1700 256.00) (#0e66c8) | brand, theme |\n| `color.action.secondary.foreground` | semantic | oklch(0.4400 0.1502 256.00) (#0050a3) | brand, theme |\n| `color.focus.ring` | semantic | oklch(0.5200 0.1700 256.00) (#0e66c8) | brand, theme |\n| `control.lg.gap` | shared (provisional) | 8px |  |\n| `control.lg.height` | shared (provisional) | 48px | density |\n| `control.lg.padding-block` | shared (provisional) | 8px |  |\n| `control.lg.padding-inline` | shared (provisional) | 20px | density |\n| `control.lg.radius` | shared (provisional) | 6px | brand |\n| `control.md.gap` | shared (provisional) | 8px | density |\n| `control.md.height` | shared (provisional) | 40px | density |\n| `control.md.padding-block` | shared (provisional) | 8px | density |\n| `control.md.padding-inline` | shared (provisional) | 16px | density |\n| `control.md.radius` | shared (provisional) | 6px | brand |\n| `control.sm.gap` | shared (provisional) | 6px | density |\n| `control.sm.height` | shared (provisional) | 32px | density |\n| `control.sm.padding-block` | shared (provisional) | 6px | density |\n| `control.sm.padding-inline` | shared (provisional) | 12px | density |\n| `control.sm.radius` | shared (provisional) | 6px | brand |\n| `focus.ring.offset` | semantic | 2px |  |\n| `focus.ring.width` | semantic | 2px |  |\n| `typography.label.lg` | semantic | 500 18px/1.5556 system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif; letter-spacing 0px | density |\n| `typography.label.md` | semantic | 500 16px/1.5 system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif; letter-spacing 0px | density |\n| `typography.label.sm` | semantic | 500 14px/1.4286 system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif; letter-spacing 0px | density |\n\n## Accessibility\n\n- Pattern: [button](https://www.w3.org/WAI/ARIA/apg/patterns/button/). Role: `button`. Accessible name: the `label` prop.\n- Enter or Space: `onPress`.\n- Focus: a tab stop; skipped while disabled.\n- disabled is announced with `aria-disabled`.\n- loading is announced with `aria-disabled`.\n- Contrast: text 4.5:1, non-text 3:1, checked for every row in every permutation by ds validate.\n\nTested by npm run test-storybook in each of: brand a, light theme; brand a, dark theme; brand b, light theme; brand b, dark theme; right to left, at the defaults; compact density, at the defaults. In each mode it checks:\n\n- axe-core, with the WCAG 2.0 to 2.2 A and AA rules, on every story\n- the contract on this page (role, name, keyboard, focus, and announced states), on the Accessibility story\n- in CI on Linux, each story's screenshot against its reference image\n\nLatest results: [CI on main](https://github.com/ben-averill/datum/actions/workflows/ci.yml?query=branch%3Amain).\n\n## Decisions\n\n- [ADR 046: One renderer and a recipe per role replace component templates, as an experiment](https://github.com/ben-averill/datum/blob/main/docs/decisions/046-one-renderer-and-a-recipe-per-role-in-place-of-component-templates.md) (Accepted)\n- [ADR 040: Agent skills are hand-written, with generated references, and every name they use is checked](https://github.com/ben-averill/datum/blob/main/docs/decisions/040-agent-skills-are-hand-written-with-generated-references-and-every-name-checked.md) (Accepted)\n- [ADR 029: A prop can be required with a boolean prop](https://github.com/ben-averill/datum/blob/main/docs/decisions/029-a-prop-can-be-required-with-a-boolean-prop.md) (Accepted)\n- [ADR 027: Two read-only subagents review what validation cannot judge](https://github.com/ben-averill/datum/blob/main/docs/decisions/027-two-read-only-subagents-review-what-validation-cannot-judge.md) (Accepted)\n- [ADR 019: Components follow the reading direction: logical CSS, checked when generated, with keyboard direction from React Aria's locale](https://github.com/ben-averill/datum/blob/main/docs/decisions/019-components-follow-the-reading-direction.md) (Accepted)\n- [ADR 014: Only props cross a component boundary, and foreground is the one value that carries into a child](https://github.com/ben-averill/datum/blob/main/docs/decisions/014-only-props-cross-a-component-boundary.md) (Accepted)\n- [ADR 005: A shared control tier of grouped plain tokens, admitted only when two components use it](https://github.com/ben-averill/datum/blob/main/docs/decisions/005-shared-control-tier.md) (Accepted)\n\n## Source\n\n- [Spec](https://github.com/ben-averill/datum/blob/main/specs/button/button.spec.yaml): `specs/button/button.spec.yaml`\n- [React component](https://github.com/ben-averill/datum/blob/main/packages/react/src/button/): `packages/react/src/button/`\n- [Resolved table](https://github.com/ben-averill/datum/blob/main/packages/specs/button.json): `packages/specs/button.json`\n- [Stories](https://github.com/ben-averill/datum/blob/main/stories/button.stories.tsx): `stories/button.stories.tsx`\n"})))()}var _;function v(){return(v=e((()=>{_=`{
  "version": 1,
  "release": "0.1.0",
  "name": "Datum",
  "description": "A small, unbranded design system. YAML specs and DTCG tokens are the only sources; React, Storybook, Figma, and docs are generated from them by the ds CLI. Color and type values are placeholders.",
  "links": {
    "llms": "llms.txt",
    "design": "DESIGN.md",
    "tokens": "packages/tokens/explorer.json",
    "icons": "packages/icons/icons.json",
    "playbooks": "packages/docs/playbooks.md",
    "migration": "packages/docs/migration.md",
    "agents": "AGENTS.md",
    "decisions": "docs/decisions/",
    "site": "https://ben-averill.github.io/datum/"
  },
  "axes": [
    {
      "name": "brand",
      "contexts": [
        "a",
        "b"
      ],
      "default": "a"
    },
    {
      "name": "theme",
      "contexts": [
        "light",
        "dark"
      ],
      "default": "light"
    },
    {
      "name": "density",
      "contexts": [
        "comfortable",
        "compact"
      ],
      "default": "comfortable"
    }
  ],
  "components": [
    {
      "name": "button",
      "title": "Button",
      "description": "Starts an action, such as saving a form or opening a dialog.",
      "status": "draft",
      "category": "actions",
      "component": "Button",
      "import": "import { Button } from '@datum/react';",
      "example": "<Button label=\\"Save\\" />",
      "props": [
        {
          "name": "emphasis",
          "type": "'primary' | 'secondary'",
          "default": "primary",
          "required": false,
          "description": "How much attention the button draws. Use one primary button per view; secondary for the actions beside it."
        },
        {
          "name": "size",
          "type": "'sm' | 'md' | 'lg'",
          "default": "md",
          "required": false,
          "description": "How large the button is, from its minimum height and padding to its text and icons. Match the size of the controls around it."
        },
        {
          "name": "label",
          "type": "string",
          "required": true,
          "description": "The text naming the action, a verb such as Save. It is also the accessible name."
        },
        {
          "name": "iconLeading",
          "type": "IconName",
          "required": false,
          "description": "A glyph to show before the label, reinforcing what the action does."
        },
        {
          "name": "iconTrailing",
          "type": "IconName",
          "required": false,
          "description": "A glyph to show after the label, such as a chevron for an action that opens something."
        },
        {
          "name": "disabled",
          "type": "boolean",
          "default": "false",
          "required": false,
          "state": "disabled",
          "description": "Prevents the action and shows the disabled state. A disabled button leaves the tab order, as a native disabled button does; say nearby what would enable it."
        },
        {
          "name": "loading",
          "type": "boolean",
          "default": "false",
          "required": false,
          "state": "loading",
          "description": "Shows that the action is in progress, with a spinner over the hidden content. The button keeps its width and focus, and ignores presses meanwhile; a loading submit button does not submit its form again, by press or by Enter in a field."
        },
        {
          "name": "loadingLabel",
          "type": "string",
          "required": false,
          "requiredWith": "loading",
          "description": "What is happening while loading, such as Saving, in the same language as the label. Required whenever loading may be true. It becomes the button's accessible name while loading, so a screen reader announces it when loading starts and the label when it ends, while the button has focus. When loading starts elsewhere, such as Enter in a form field, the app announces progress or the result in a live region."
        },
        {
          "name": "type",
          "type": "'button' | 'submit'",
          "default": "button",
          "required": false,
          "description": "What pressing it does inside a form. button runs only its own action; submit submits the form it is in, as Enter in a field also does."
        }
      ],
      "parts": [
        {
          "name": "container",
          "description": "The pressable surface that holds the other parts. The icons and label sit in a row in reading order; the spinner sits over them."
        },
        {
          "name": "icon-leading",
          "description": "An optional icon before the label.",
          "component": "Icon",
          "when": "iconLeading"
        },
        {
          "name": "label",
          "description": "The visible text naming the action. It stays on one line while there is room, and wraps when the text is enlarged or space runs out, so the button grows taller rather than clipping it."
        },
        {
          "name": "icon-trailing",
          "description": "An optional icon after the label.",
          "component": "Icon",
          "when": "iconTrailing"
        },
        {
          "name": "spinner",
          "description": "Shows that the action is in progress, centered over the icons and label, which stay in place but hidden so the button keeps its width. With a loading label, the spinner is named by it and the hidden content leaves the accessible name, so the button is announced by what is happening (Saving). If a platform cannot require the loading label and it is missing, the spinner is decorative and the name stays the label. Animated by each platform; it reduces to a still glyph when the reader asks for reduced motion.",
          "component": "Icon",
          "when": "loading"
        }
      ],
      "states": [
        "hover",
        "pressed",
        "focus-visible",
        "loading",
        "disabled"
      ],
      "events": [
        {
          "name": "onPress",
          "description": "The user activated the button, by pointer, touch, Enter, or Space.",
          "blockedBy": [
            "disabled",
            "loading"
          ]
        }
      ],
      "accessibility": {
        "pattern": "button",
        "role": "button",
        "name": "label",
        "keyboard": [
          {
            "keys": [
              "Enter",
              "Space"
            ],
            "fires": "onPress"
          }
        ],
        "focus": {
          "tabStop": true,
          "disabled": "skipped"
        },
        "announced": [
          {
            "state": "disabled",
            "attribute": "aria-disabled"
          },
          {
            "state": "loading",
            "attribute": "aria-disabled"
          }
        ]
      },
      "usage": {
        "do": [
          "Name the action with a verb, such as Save or Delete, in a word or two.",
          "Use one primary button per view, for the action most people take next; make the others secondary.",
          "Show loading while the action runs, rather than disabling the button.",
          "Write the loading label as the action in progress, such as Saving or Sending.",
          "When a form submits from a field, announce its progress or result in a live region; the button is announced only while it has focus.",
          "Use submit for the button that sends a form, so Enter in a field sends it too."
        ],
        "dont": [
          "Use a button to go to another page; use a link.",
          "Disable a button without saying nearby what would enable it.",
          "Put an icon on every button in a group; save icons for the ones they make easier to tell apart."
        ]
      },
      "bindings": [
        {
          "target": "container.background",
          "layers": [
            {
              "from": "base",
              "token": "color.action.{emphasis}.background"
            },
            {
              "from": "states.hover",
              "token": "color.action.{emphasis}.background-hover"
            },
            {
              "from": "states.pressed",
              "token": "color.action.{emphasis}.background-active"
            },
            {
              "from": "states.disabled",
              "token": "color.action.disabled.background"
            }
          ]
        },
        {
          "target": "container.foreground",
          "layers": [
            {
              "from": "base",
              "token": "color.action.{emphasis}.foreground"
            },
            {
              "from": "states.disabled",
              "token": "color.action.disabled.foreground"
            }
          ]
        },
        {
          "target": "container.min-height",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.height"
            }
          ]
        },
        {
          "target": "container.padding-inline",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.padding-inline"
            }
          ]
        },
        {
          "target": "container.padding-block",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.padding-block"
            }
          ]
        },
        {
          "target": "container.gap",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.gap"
            }
          ]
        },
        {
          "target": "container.radius",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.radius"
            }
          ]
        },
        {
          "target": "label.typography",
          "layers": [
            {
              "from": "base",
              "token": "typography.label.{size}"
            }
          ]
        },
        {
          "target": "container.border-color",
          "layers": [
            {
              "from": "variants.emphasis.secondary",
              "token": "color.action.secondary.border"
            },
            {
              "from": "states.disabled",
              "token": "color.action.disabled.border"
            }
          ]
        },
        {
          "target": "container.border-width",
          "layers": [
            {
              "from": "variants.emphasis.secondary",
              "token": "border.width.default"
            }
          ]
        },
        {
          "target": "container.focus-ring-color",
          "layers": [
            {
              "from": "states.focus-visible",
              "token": "color.focus.ring"
            }
          ]
        },
        {
          "target": "container.focus-ring-width",
          "layers": [
            {
              "from": "states.focus-visible",
              "token": "focus.ring.width"
            }
          ]
        },
        {
          "target": "container.focus-ring-offset",
          "layers": [
            {
              "from": "states.focus-visible",
              "token": "focus.ring.offset"
            }
          ]
        }
      ],
      "tokens": [
        "border.width.default",
        "color.action.disabled.background",
        "color.action.disabled.border",
        "color.action.disabled.foreground",
        "color.action.primary.background",
        "color.action.primary.background-active",
        "color.action.primary.background-hover",
        "color.action.primary.foreground",
        "color.action.secondary.background",
        "color.action.secondary.background-active",
        "color.action.secondary.background-hover",
        "color.action.secondary.border",
        "color.action.secondary.foreground",
        "color.focus.ring",
        "control.lg.gap",
        "control.lg.height",
        "control.lg.padding-block",
        "control.lg.padding-inline",
        "control.lg.radius",
        "control.md.gap",
        "control.md.height",
        "control.md.padding-block",
        "control.md.padding-inline",
        "control.md.radius",
        "control.sm.gap",
        "control.sm.height",
        "control.sm.padding-block",
        "control.sm.padding-inline",
        "control.sm.radius",
        "focus.ring.offset",
        "focus.ring.width",
        "typography.label.lg",
        "typography.label.md",
        "typography.label.sm"
      ],
      "links": {
        "docs": "packages/docs/button.md",
        "data": "packages/docs/button.json",
        "table": "packages/specs/button.json",
        "storybook": "Components/Actions/Button"
      }
    },
    {
      "name": "icon",
      "title": "Icon",
      "description": "A symbol from the icon set, sized to sit beside text at the same size. It follows the text color around it unless a tone is set.",
      "status": "draft",
      "category": "media",
      "component": "Icon",
      "import": "import { Icon } from '@datum/react';",
      "example": "<Icon name=\\"settings\\" />",
      "props": [
        {
          "name": "name",
          "type": "IconName",
          "required": true,
          "description": "Which glyph to draw, by its name in icons/icons.yaml."
        },
        {
          "name": "label",
          "type": "string",
          "required": false,
          "description": "What the icon means, for an icon that stands alone. Without it the icon is decorative and hidden from assistive technology."
        },
        {
          "name": "size",
          "type": "'sm' | 'md' | 'lg'",
          "default": "md",
          "required": false,
          "description": "Matches the line height of text at the same size, so an icon beside a label lines up with it."
        },
        {
          "name": "tone",
          "type": "'inherit' | 'default' | 'muted'",
          "default": "inherit",
          "required": false,
          "description": "The color. inherit takes the foreground of the part the icon sits in, as inside a button; default and muted are for an icon on a surface of its own."
        }
      ],
      "parts": [
        {
          "name": "glyph",
          "description": "The symbol, drawn as strokes in the foreground color. A glyph that points along the reading direction mirrors in right-to-left layouts; its entry in icons/icons.yaml says whether it does, so no prop sets it."
        }
      ],
      "states": [],
      "events": [],
      "accessibility": {
        "pattern": "none",
        "role": "img",
        "name": "label",
        "keyboard": [],
        "announced": []
      },
      "usage": {
        "do": [
          "Give an icon that stands alone, with no text beside it, a label saying what it means.",
          "Set the size to the size of the text it sits beside."
        ],
        "dont": [
          "Label an icon that repeats the text next to it; leave it decorative.",
          "Rely on an icon's color alone to carry meaning."
        ]
      },
      "bindings": [
        {
          "target": "glyph.size",
          "layers": [
            {
              "from": "base",
              "token": "icon.size.{size}"
            }
          ]
        },
        {
          "target": "glyph.stroke-width",
          "layers": [
            {
              "from": "base",
              "token": "icon.stroke-width"
            }
          ]
        },
        {
          "target": "glyph.foreground",
          "layers": [
            {
              "from": "variants.tone.default",
              "token": "color.icon.default"
            },
            {
              "from": "variants.tone.muted",
              "token": "color.icon.muted"
            }
          ]
        }
      ],
      "tokens": [
        "color.icon.default",
        "color.icon.muted",
        "icon.size.lg",
        "icon.size.md",
        "icon.size.sm",
        "icon.stroke-width"
      ],
      "links": {
        "docs": "packages/docs/icon.md",
        "data": "packages/docs/icon.json",
        "table": "packages/specs/icon.json",
        "storybook": "Components/Media/Icon"
      }
    }
  ],
  "tokens": [
    {
      "path": "border.width.default",
      "cssVar": "--border-width-default",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "border.width.strong",
      "cssVar": "--border-width-strong",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.sm",
      "cssVar": "--radius-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.md",
      "cssVar": "--radius-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.lg",
      "cssVar": "--radius-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.full",
      "cssVar": "--radius-full",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "focus.ring.width",
      "cssVar": "--focus-ring-width",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "focus.ring.offset",
      "cssVar": "--focus-ring-offset",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "icon.size.sm",
      "cssVar": "--icon-size-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "icon.size.md",
      "cssVar": "--icon-size-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "icon.size.lg",
      "cssVar": "--icon-size-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "icon.stroke-width",
      "cssVar": "--icon-stroke-width",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "typography.body.sm",
      "cssVar": "--typography-body-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.body.md",
      "cssVar": "--typography-body-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.body.lg",
      "cssVar": "--typography-body-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.label.sm",
      "cssVar": "--typography-label-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "typography.label.md",
      "cssVar": "--typography-label-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "typography.label.lg",
      "cssVar": "--typography-label-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "typography.heading.sm",
      "cssVar": "--typography-heading-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "brand"
      ],
      "boundBy": []
    },
    {
      "path": "typography.heading.md",
      "cssVar": "--typography-heading-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "brand"
      ],
      "boundBy": []
    },
    {
      "path": "typography.heading.lg",
      "cssVar": "--typography-heading-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "brand"
      ],
      "boundBy": []
    },
    {
      "path": "typography.code.sm",
      "cssVar": "--typography-code-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.code.md",
      "cssVar": "--typography-code-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.code.lg",
      "cssVar": "--typography-code-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "container.sm",
      "cssVar": "--container-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "container.md",
      "cssVar": "--container-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "container.lg",
      "cssVar": "--container-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "color.surface.default",
      "cssVar": "--color-surface-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.surface.raised",
      "cssVar": "--color-surface-raised",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.surface.sunken",
      "cssVar": "--color-surface-sunken",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.surface.inverse",
      "cssVar": "--color-surface-inverse",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.text.default",
      "cssVar": "--color-text-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        },
        {
          "against": "color.surface.sunken",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.muted",
      "cssVar": "--color-text-muted",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.inverse",
      "cssVar": "--color-text-inverse",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.inverse",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.link",
      "cssVar": "--color-text-link",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.disabled",
      "cssVar": "--color-text-disabled",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.text.success",
      "cssVar": "--color-text-success",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.danger",
      "cssVar": "--color-text-danger",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.warning",
      "cssVar": "--color-text-warning",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.icon.default",
      "cssVar": "--color-icon-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        },
        {
          "against": "color.surface.raised",
          "min": 3
        }
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "color.icon.muted",
      "cssVar": "--color-icon-muted",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        }
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "color.border.default",
      "cssVar": "--color-border-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.border.strong",
      "cssVar": "--color-border-strong",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.action.primary.background",
      "cssVar": "--color-action-primary-background",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.primary.background-hover",
      "cssVar": "--color-action-primary-background-hover",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.primary.background-active",
      "cssVar": "--color-action-primary-background-active",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.primary.foreground",
      "cssVar": "--color-action-primary-foreground",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.action.primary.background",
          "min": 4.5
        },
        {
          "against": "color.action.primary.background-hover",
          "min": 4.5
        },
        {
          "against": "color.action.primary.background-active",
          "min": 4.5
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.background",
      "cssVar": "--color-action-secondary-background",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.background-hover",
      "cssVar": "--color-action-secondary-background-hover",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.background-active",
      "cssVar": "--color-action-secondary-background-active",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.border",
      "cssVar": "--color-action-secondary-border",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.foreground",
      "cssVar": "--color-action-secondary-foreground",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.action.secondary.background",
          "min": 4.5
        },
        {
          "against": "color.action.secondary.background-hover",
          "min": 4.5
        },
        {
          "against": "color.action.secondary.background-active",
          "min": 4.5
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.disabled.background",
      "cssVar": "--color-action-disabled-background",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.disabled.foreground",
      "cssVar": "--color-action-disabled-foreground",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.disabled.border",
      "cssVar": "--color-action-disabled-border",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.focus.ring",
      "cssVar": "--color-focus-ring",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        },
        {
          "against": "color.surface.raised",
          "min": 3
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "space.2xs",
      "cssVar": "--space-2xs",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.xs",
      "cssVar": "--space-xs",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.sm",
      "cssVar": "--space-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.md",
      "cssVar": "--space-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.lg",
      "cssVar": "--space-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.xl",
      "cssVar": "--space-xl",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.2xl",
      "cssVar": "--space-2xl",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.sm.font-size",
      "cssVar": "--type-sm-font-size",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.sm.line-height",
      "cssVar": "--type-sm-line-height",
      "type": "number",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.sm.leading",
      "cssVar": "--type-sm-leading",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.md.font-size",
      "cssVar": "--type-md-font-size",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.md.line-height",
      "cssVar": "--type-md-line-height",
      "type": "number",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.md.leading",
      "cssVar": "--type-md-leading",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.lg.font-size",
      "cssVar": "--type-lg-font-size",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.lg.line-height",
      "cssVar": "--type-lg-line-height",
      "type": "number",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.lg.leading",
      "cssVar": "--type-lg-leading",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.sm.height",
      "cssVar": "--control-sm-height",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.padding-inline",
      "cssVar": "--control-sm-padding-inline",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.padding-block",
      "cssVar": "--control-sm-padding-block",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.gap",
      "cssVar": "--control-sm-gap",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.font-size",
      "cssVar": "--control-sm-font-size",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.sm.radius",
      "cssVar": "--control-sm-radius",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "brand"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.height",
      "cssVar": "--control-md-height",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.padding-inline",
      "cssVar": "--control-md-padding-inline",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.padding-block",
      "cssVar": "--control-md-padding-block",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.gap",
      "cssVar": "--control-md-gap",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.font-size",
      "cssVar": "--control-md-font-size",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.md.radius",
      "cssVar": "--control-md-radius",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "brand"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.height",
      "cssVar": "--control-lg-height",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.padding-inline",
      "cssVar": "--control-lg-padding-inline",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.padding-block",
      "cssVar": "--control-lg-padding-block",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.gap",
      "cssVar": "--control-lg-gap",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.font-size",
      "cssVar": "--control-lg-font-size",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.lg.radius",
      "cssVar": "--control-lg-radius",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "brand"
      ],
      "boundBy": [
        "button"
      ]
    }
  ],
  "icons": [
    {
      "name": "arrow-left",
      "mirror": true
    },
    {
      "name": "arrow-right",
      "mirror": true
    },
    {
      "name": "check",
      "mirror": false
    },
    {
      "name": "chevron-down",
      "mirror": false
    },
    {
      "name": "chevron-left",
      "mirror": true
    },
    {
      "name": "chevron-right",
      "mirror": true
    },
    {
      "name": "chevron-up",
      "mirror": false
    },
    {
      "name": "circle-check",
      "mirror": false
    },
    {
      "name": "circle-exclamation-point",
      "mirror": false
    },
    {
      "name": "copy",
      "mirror": false
    },
    {
      "name": "external-link",
      "mirror": false
    },
    {
      "name": "eye",
      "mirror": false
    },
    {
      "name": "eye-off",
      "mirror": false
    },
    {
      "name": "house",
      "mirror": false
    },
    {
      "name": "info",
      "mirror": false
    },
    {
      "name": "loader-circle",
      "mirror": false
    },
    {
      "name": "log-out",
      "mirror": true
    },
    {
      "name": "menu",
      "mirror": false
    },
    {
      "name": "minus",
      "mirror": false
    },
    {
      "name": "plus",
      "mirror": false
    },
    {
      "name": "redo-2",
      "mirror": true
    },
    {
      "name": "search",
      "mirror": false
    },
    {
      "name": "settings",
      "mirror": false
    },
    {
      "name": "trash",
      "mirror": false
    },
    {
      "name": "triangle-exclamation-point",
      "mirror": false
    },
    {
      "name": "undo-2",
      "mirror": true
    },
    {
      "name": "user",
      "mirror": false
    },
    {
      "name": "x",
      "mirror": false
    }
  ],
  "playbooks": [
    {
      "id": "edit-token",
      "title": "Edit a token value",
      "bump": "Patch or minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#edit-token"
    },
    {
      "id": "add-token",
      "title": "Add a token",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#add-token"
    },
    {
      "id": "add-component",
      "title": "Add a component",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#add-component"
    },
    {
      "id": "add-variant",
      "title": "Add a variant or state",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#add-variant"
    },
    {
      "id": "deprecate",
      "title": "Deprecate a token, component, prop, value, or icon",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#deprecate"
    },
    {
      "id": "rename",
      "title": "Rename",
      "bump": "Minor, then major on removal",
      "needs": [],
      "link": "packages/docs/playbooks.md#rename"
    },
    {
      "id": "remove",
      "title": "Remove",
      "bump": "Major",
      "needs": [],
      "link": "packages/docs/playbooks.md#remove"
    },
    {
      "id": "change-pipeline",
      "title": "Change the pipeline itself",
      "bump": "Depends on output impact",
      "needs": [],
      "link": "packages/docs/playbooks.md#change-pipeline"
    }
  ],
  "skills": [
    {
      "name": "datum-buttons",
      "description": "Choose and write Datum buttons, deciding button or link, primary or secondary emphasis, size, icons, loading or disabled, and submit. Use when adding, reviewing, or changing an action in a UI built with Datum.",
      "link": "skills/datum-buttons/SKILL.md"
    },
    {
      "name": "datum-review",
      "description": "Review UI code built with the Datum design system against each component's usage guidance, its accessibility contract, and DESIGN.md's rules, reporting each finding as must, should, or consider with a fix. Use when asked to review, audit, or check a screen, component, or pull request that uses Datum.",
      "link": "skills/datum-review/SKILL.md"
    },
    {
      "name": "datum-setup",
      "description": "Set up the Datum design system in a React project, with its tokens and component styles, its brand, theme, and density, and its design context. Use when adding Datum to a project, when Datum components render unstyled, or when switching a brand, theme, or density.",
      "link": "skills/datum-setup/SKILL.md"
    }
  ]
}
`})))()}var y;function b(){return(b=e((()=>{y=`---
version: alpha
name: "Datum, brand a"
description: "A small, unbranded design system. YAML specs and DTCG tokens are the only sources; React, Storybook, Figma, and docs are generated from them by the ds CLI. Color and type values are placeholders. This file is brand a at the default density, with light and dark colors."
omitted:
  - section: motion
    reason: "Datum defines no motion tokens yet; components animate only through their states."
colors:
  primary: "{colors.light.action-primary-background}"
  light:
    surface-default: "#fff"
    surface-raised: "#f4f5f6"
    surface-sunken: "#e6e8ea"
    surface-inverse: "#1d1f23"
    text-default: "#1d1f23"
    text-muted: "#656970"
    text-inverse: "#f4f5f6"
    text-link: "#0e66c8"
    text-disabled: "#9a9fa5"
    text-success: "#00642b"
    text-danger: "#9e000e"
    text-warning: "#704a00"
    icon-default: "#4f5359"
    icon-muted: "#7f838b"
    border-default: "#d2d4d9"
    border-strong: "#7f838b"
    action-primary-background: "#0e66c8"
    action-primary-background-hover: "#0050a3"
    action-primary-background-active: "#003672"
    action-primary-foreground: "#fff"
    action-secondary-background: "#fff"
    action-secondary-background-hover: "#f4f5f6"
    action-secondary-background-active: "#e6e8ea"
    action-secondary-border: "#0e66c8"
    action-secondary-foreground: "#0050a3"
    action-disabled-background: "#e6e8ea"
    action-disabled-foreground: "#9a9fa5"
    action-disabled-border: "#d2d4d9"
    focus-ring: "#0e66c8"
  dark:
    surface-default: "#0e0f12"
    surface-raised: "#1d1f23"
    surface-sunken: "#000"
    surface-inverse: "#f4f5f6"
    text-default: "#f4f5f6"
    text-muted: "#9a9fa5"
    text-inverse: "#1d1f23"
    text-link: "#92c1ff"
    text-disabled: "#656970"
    text-success: "#83d494"
    text-danger: "#ffa196"
    text-warning: "#ebb25f"
    icon-default: "#d2d4d9"
    icon-muted: "#9a9fa5"
    border-default: "#35383d"
    border-strong: "#9a9fa5"
    action-primary-background: "#92c1ff"
    action-primary-background-hover: "#5a9ffb"
    action-primary-background-active: "#b9d7ff"
    action-primary-foreground: "#0e0f12"
    action-secondary-background: "#0e0f12"
    action-secondary-background-hover: "#1d1f23"
    action-secondary-background-active: "#35383d"
    action-secondary-border: "#92c1ff"
    action-secondary-foreground: "#92c1ff"
    action-disabled-background: "#35383d"
    action-disabled-foreground: "#656970"
    action-disabled-border: "#35383d"
    focus-ring: "#92c1ff"
typography:
  body-sm:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "1.4286"
    letterSpacing: "0px"
  body-md:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "1.5"
    letterSpacing: "0px"
  body-lg:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: "1.5556"
    letterSpacing: "0px"
  label-sm:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "1.4286"
    letterSpacing: "0px"
  label-md:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: "1.5"
    letterSpacing: "0px"
  label-lg:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 500
    lineHeight: "1.5556"
    letterSpacing: "0px"
  heading-sm:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: "1.4"
    letterSpacing: "-0.25px"
  heading-md:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: "1.3334"
    letterSpacing: "-0.25px"
  heading-lg:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: "1.2"
    letterSpacing: "-0.25px"
  code-sm:
    fontFamily: "ui-monospace, Roboto Mono, SFMono-Regular, Menlo, Consolas, Cascadia Code, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "1.4286"
    letterSpacing: "0px"
  code-md:
    fontFamily: "ui-monospace, Roboto Mono, SFMono-Regular, Menlo, Consolas, Cascadia Code, monospace"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "1.5"
    letterSpacing: "0px"
  code-lg:
    fontFamily: "ui-monospace, Roboto Mono, SFMono-Regular, Menlo, Consolas, Cascadia Code, monospace"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: "1.5556"
    letterSpacing: "0px"
rounded:
  sm: "4px"
  md: "6px"
  lg: "12px"
  full: "999px"
  control:
    sm: "6px"
    md: "6px"
    lg: "6px"
spacing:
  2xs: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  control:
    sm-height: "32px"
    sm-padding-inline: "12px"
    sm-padding-block: "6px"
    sm-gap: "6px"
    sm-font-size: "14px"
    md-height: "40px"
    md-padding-inline: "16px"
    md-padding-block: "8px"
    md-gap: "8px"
    md-font-size: "16px"
    lg-height: "48px"
    lg-padding-inline: "20px"
    lg-padding-block: "8px"
    lg-gap: "8px"
    lg-font-size: "18px"
  icon:
    size-sm: "20px"
    size-md: "24px"
    size-lg: "28px"
    stroke-width: "2px"
components:
  button-primary:
    backgroundColor: "{colors.light.action-primary-background}"
    textColor: "{colors.light.action-primary-foreground}"
    height: "{spacing.control.md-height}"
    padding: "{spacing.control.md-padding-inline}"
    rounded: "{rounded.control.md}"
    typography: "{typography.label-md}"
  button-primary-hover:
    backgroundColor: "{colors.light.action-primary-background-hover}"
  button-primary-pressed:
    backgroundColor: "{colors.light.action-primary-background-active}"
  button-primary-disabled:
    backgroundColor: "{colors.light.action-disabled-background}"
    textColor: "{colors.light.action-disabled-foreground}"
  button-secondary:
    backgroundColor: "{colors.light.action-secondary-background}"
    textColor: "{colors.light.action-secondary-foreground}"
    height: "{spacing.control.md-height}"
    padding: "{spacing.control.md-padding-inline}"
    rounded: "{rounded.control.md}"
    typography: "{typography.label-md}"
  button-secondary-hover:
    backgroundColor: "{colors.light.action-secondary-background-hover}"
  button-secondary-pressed:
    backgroundColor: "{colors.light.action-secondary-background-active}"
  button-secondary-disabled:
    backgroundColor: "{colors.light.action-disabled-background}"
    textColor: "{colors.light.action-disabled-foreground}"
  button-sm:
    height: "{spacing.control.sm-height}"
    padding: "{spacing.control.sm-padding-inline}"
    rounded: "{rounded.control.sm}"
    typography: "{typography.label-sm}"
  button-md:
    height: "{spacing.control.md-height}"
    padding: "{spacing.control.md-padding-inline}"
    rounded: "{rounded.control.md}"
    typography: "{typography.label-md}"
  button-lg:
    height: "{spacing.control.lg-height}"
    padding: "{spacing.control.lg-padding-inline}"
    rounded: "{rounded.control.lg}"
    typography: "{typography.label-lg}"
  icon-inherit:
    size: "{spacing.icon.size-md}"
  icon-default:
    size: "{spacing.icon.size-md}"
    textColor: "{colors.light.icon-default}"
  icon-muted:
    size: "{spacing.icon.size-md}"
    textColor: "{colors.light.icon-muted}"
  icon-sm:
    size: "{spacing.icon.size-sm}"
  icon-md:
    size: "{spacing.icon.size-md}"
  icon-lg:
    size: "{spacing.icon.size-lg}"
---

# Datum: brand a

Generated by ds generate from the tokens and the component specs (ADR 039). Do not edit: change the sources, then run npm run generate. The other brands' files are in [brand b](https://github.com/ben-averill/datum/blob/main/packages/design/b/DESIGN.md); the machine-readable index is [the manifest](manifest.json).

## Overview

Datum is an unbranded, spec-driven design system, built to be forked: a template for trying design system pipelines and architectures. Its YAML specs and DTCG tokens are the only sources, and React, Storybook, Figma, and docs are generated from them.

This file describes brand a, one of 2 placeholder brands (a, b). Every hue, type family, and radius here is a placeholder that a fork replaces. What carries over is the structure: the token tiers, the brand, theme, and density axes, and the rules under Do's and Don'ts.

- **Brand and style:** a template default. No personality, audience, or mood has been chosen; when a fork chooses one, it belongs here, written in the sources.
- **Feel:** neutral and functional, with one accent color for actions and 2 densities (comfortable and compact).

## Colors

Colors are semantic roles, never raw palette steps: surface (4), text (8), icon (2), border (2), action (12), focus (1). Each role has a light and a dark value, under \`colors.light\` and \`colors.dark\`; \`primary\` is the primary action background. The values are oklch placeholders derived from one hue per brand, written here as sRGB hex.

14 foreground colors declare the surfaces they must stand apart from, and \`ds validate\` checks each pair in every brand and theme.

## Typography

12 composites in four roles: body, label, heading, and code, each in sm, md, and lg. Families are system font stacks (2 in this brand), placeholders for a fork's type. Headings keep their size in both densities; body, label, and control text step down one size in compact.

## Layout

Spacing is a scale from \`space.2xs\` to \`space.2xl\` at the comfortable density; compact tightens it. Controls share one sizing group, \`control.{sm,md,lg}\` (height, padding, gap, radius), so a button and a future input line up. Components that fill their container may respond to its width at \`container.sm\`, \`container.md\`, and \`container.lg\`.

## Elevation & Depth

There are no shadow tokens. Hierarchy comes from three surfaces, \`surface.default\`, \`surface.raised\`, and \`surface.sunken\`, and from borders: a part with a border must stand apart from every surface by its border or its background.

## Shapes

Corners come from \`rounded\` (sm, md, lg, full); controls take theirs from \`rounded.control\`, one per control size, which each brand maps to its own step.

## Voice & Content Strategy

A template default: no tone of voice has been chosen. The rules that exist are per component, in each spec's usage guidance, such as naming a button's action with a verb. Interface copy in sentence case.

## Components

### Button

Starts an action, such as saving a form or opening a dialog. \`import { Button } from '@datum/react';\`

Recipes: the \`button-*\` keys under \`components\`, one per variant and state at the default size, and one per size. The full API, every resolved row, and the accessibility contract are on [its docs page](button.md).

### Icon

A symbol from the icon set, sized to sit beside text at the same size. It follows the text color around it unless a tone is set. \`import { Icon } from '@datum/react';\`

Recipes: the \`icon-*\` keys under \`components\`, one per variant and state at the default size, and one per size. The full API, every resolved row, and the accessibility contract are on [its docs page](icon.md).

## Do's and Don'ts

- Components MUST bind semantic or shared tokens (\`color.*\`, \`typography.*\`, \`space.*\`, \`radius.*\`, \`control.*\`, and the rest), never palette, dimension, font, or brand tokens.
- Text MUST meet 4.5:1 against its surface, and borders, icons, and focus rings 3:1, in every brand and theme; disabled states are exempt.
- Hover, pressed, and focus-visible are states the component shows on its own; they MUST NOT be props.
- A value that differs between brands, themes, or densities MUST come from a token, so switching \`data-brand\`, \`data-theme\`, or \`data-density\` changes it.
- A new shared-tier group (such as \`control\`) SHOULD be used by at least two components.
- Do (button): Name the action with a verb, such as Save or Delete, in a word or two.
- Do (button): Use one primary button per view, for the action most people take next; make the others secondary.
- Do (button): Show loading while the action runs, rather than disabling the button.
- Do (button): Write the loading label as the action in progress, such as Saving or Sending.
- Do (button): When a form submits from a field, announce its progress or result in a live region; the button is announced only while it has focus.
- Do (button): Use submit for the button that sends a form, so Enter in a field sends it too.
- Don't (button): Use a button to go to another page; use a link.
- Don't (button): Disable a button without saying nearby what would enable it.
- Don't (button): Put an icon on every button in a group; save icons for the ones they make easier to tell apart.
- Do (icon): Give an icon that stands alone, with no text beside it, a label saying what it means.
- Do (icon): Set the size to the size of the text it sits beside.
- Don't (icon): Label an icon that repeats the text next to it; leave it decorative.
- Don't (icon): Rely on an icon's color alone to carry meaning.

## Accessibility

Every component follows a WAI-ARIA Authoring Practices pattern, named in its spec. Every story is tested in each brand and theme, right to left, and compact, with axe-core, and each component's accessibility contract (role, name, keys, focus, announced states) is checked on the rendered component.

## Icons

28 Lucide glyphs; 7 mirror in right-to-left layouts (arrow-left, arrow-right, chevron-left, chevron-right, log-out, redo-2, undo-2). Icons take their size from \`spacing.icon\`, matching the line height of text at the same size, and follow the text color unless given a tone. The set is in [icons.json](https://github.com/ben-averill/datum/blob/main/packages/icons/icons.json).

## Axes

- **brand:** a, b (default a). Set \`data-brand\` on any element; nested regions work in any order.
- **theme:** light, dark (default light). Set \`data-theme\` on any element; nested regions work in any order.
- **density:** comfortable, compact (default comfortable). Set \`data-density\` on any element; nested regions work in any order.

Every value in every combination is in [the token data](https://github.com/ben-averill/datum/blob/main/packages/tokens/explorer.json).
`})))()}var x;function S(){return(S=e((()=>{x="# Generated: do not edit\n\nEvery file here is copied by `ds generate` from Datum's generated docs, for the `datum-review` skill that links\nit (ADR 040). Links to the other files here stay local; any other link points at the file in the repository.\nChange the source, the spec, the tokens, or the generator, then run `npm run generate`; never edit these by hand.\n\n- `manifest.json`: from `packages/manifest/manifest.json`\n- `button.md`: from `packages/docs/button.md`\n- `icon.md`: from `packages/docs/icon.md`\n- `DESIGN.md`: from `DESIGN.md`\n"})))()}var C;function w(){return(w=e((()=>{C="<!-- Generated by ds generate from specs/button/button.spec.yaml (generators/docs/). Do not edit: change the spec or the generator, then run npm run generate. -->\n\n# Button\n\nStarts an action, such as saving a form or opening a dialog.\n\nStatus: draft. Category: Actions.\n\n```tsx\nimport { Button } from '@datum/react';\n\n<Button label=\"Save\" />\n```\n\n## Usage\n\nDo:\n\n- Name the action with a verb, such as Save or Delete, in a word or two.\n- Use one primary button per view, for the action most people take next; make the others secondary.\n- Show loading while the action runs, rather than disabling the button.\n- Write the loading label as the action in progress, such as Saving or Sending.\n- When a form submits from a field, announce its progress or result in a live region; the button is announced only while it has focus.\n- Use submit for the button that sends a form, so Enter in a field sends it too.\n\nDon't:\n\n- Use a button to go to another page; use a link.\n- Disable a button without saying nearby what would enable it.\n- Put an icon on every button in a group; save icons for the ones they make easier to tell apart.\n\n## Anatomy\n\n| Part | What it is | Component | Shown when |\n| --- | --- | --- | --- |\n| `container` | The pressable surface that holds the other parts. The icons and label sit in a row in reading order; the spinner sits over them. |  | always |\n| `icon-leading` | An optional icon before the label. | Icon | `iconLeading` |\n| `label` | The visible text naming the action. It stays on one line while there is room, and wraps when the text is enlarged or space runs out, so the button grows taller rather than clipping it. |  | always |\n| `icon-trailing` | An optional icon after the label. | Icon | `iconTrailing` |\n| `spinner` | Shows that the action is in progress, centered over the icons and label, which stay in place but hidden so the button keeps its width. With a loading label, the spinner is named by it and the hidden content leaves the accessible name, so the button is announced by what is happening (Saving). If a platform cannot require the loading label and it is missing, the spinner is decorative and the name stays the label. Animated by each platform; it reduces to a still glyph when the reader asks for reduced motion. | Icon | `loading` |\n\n## Props\n\n| Prop | Type | Default | Required | Description |\n| --- | --- | --- | --- | --- |\n| `emphasis` | `'primary' \\| 'secondary'` | `primary` |  | How much attention the button draws. Use one primary button per view; secondary for the actions beside it. |\n| `size` | `'sm' \\| 'md' \\| 'lg'` | `md` |  | How large the button is, from its minimum height and padding to its text and icons. Match the size of the controls around it. |\n| `label` | `string` |  | yes | The text naming the action, a verb such as Save. It is also the accessible name. |\n| `iconLeading` | `IconName` |  |  | A glyph to show before the label, reinforcing what the action does. |\n| `iconTrailing` | `IconName` |  |  | A glyph to show after the label, such as a chevron for an action that opens something. |\n| `disabled` | `boolean` | `false` |  | Prevents the action and shows the disabled state. A disabled button leaves the tab order, as a native disabled button does; say nearby what would enable it. |\n| `loading` | `boolean` | `false` |  | Shows that the action is in progress, with a spinner over the hidden content. The button keeps its width and focus, and ignores presses meanwhile; a loading submit button does not submit its form again, by press or by Enter in a field. |\n| `loadingLabel` | `string` |  | with `loading` | What is happening while loading, such as Saving, in the same language as the label. Required whenever loading may be true. It becomes the button's accessible name while loading, so a screen reader announces it when loading starts and the label when it ends, while the button has focus. When loading starts elsewhere, such as Enter in a form field, the app announces progress or the result in a live region. |\n| `type` | `'button' \\| 'submit'` | `button` |  | What pressing it does inside a form. button runs only its own action; submit submits the form it is in, as Enter in a field also does. |\n\n### Events\n\n| Event | Description | Not fired while |\n| --- | --- | --- |\n| `onPress` | The user activated the button, by pointer, touch, Enter, or Space. | disabled, loading |\n\n## States\n\nBesides rest: hover, pressed, focus-visible, loading, disabled. A later state wins where several apply.\n\n## Tokens\n\nEach layer sets bindings over the ones before it.\n\n| Layer | Part | Property | Token |\n| --- | --- | --- | --- |\n| Base | `container` | background | `color.action.{emphasis}.background` |\n| Base | `container` | foreground | `color.action.{emphasis}.foreground` |\n| Base | `container` | min-height | `control.{size}.height` |\n| Base | `container` | padding-inline | `control.{size}.padding-inline` |\n| Base | `container` | padding-block | `control.{size}.padding-block` |\n| Base | `container` | gap | `control.{size}.gap` |\n| Base | `container` | radius | `control.{size}.radius` |\n| Base | `label` | typography | `typography.label.{size}` |\n| emphasis: secondary | `container` | border-color | `color.action.secondary.border` |\n| emphasis: secondary | `container` | border-width | `border.width.default` |\n| hover state | `container` | background | `color.action.{emphasis}.background-hover` |\n| pressed state | `container` | background | `color.action.{emphasis}.background-active` |\n| focus-visible state | `container` | focus-ring-color | `color.focus.ring` |\n| focus-visible state | `container` | focus-ring-width | `focus.ring.width` |\n| focus-visible state | `container` | focus-ring-offset | `focus.ring.offset` |\n| disabled state | `container` | background | `color.action.disabled.background` |\n| disabled state | `container` | border-color | `color.action.disabled.border` |\n| disabled state | `container` | foreground | `color.action.disabled.foreground` |\n\nValues at the defaults (brand a, theme light, density comfortable). Every row and permutation is in the JSON beside this file.\n\n| Token | Tier | Value | Changes with |\n| --- | --- | --- | --- |\n| `border.width.default` | semantic | 1px |  |\n| `color.action.disabled.background` | semantic | oklch(0.9300 0.0036 260.00) (#e6e8ea) | theme |\n| `color.action.disabled.border` | semantic | oklch(0.8700 0.0066 260.00) (#d2d4d9) | theme |\n| `color.action.disabled.foreground` | semantic | oklch(0.7000 0.0108 260.00) (#9a9fa5) | theme |\n| `color.action.primary.background` | semantic | oklch(0.5200 0.1700 256.00) (#0e66c8) | brand, theme |\n| `color.action.primary.background-active` | semantic | oklch(0.3400 0.1161 256.00) (#003672) | brand, theme |\n| `color.action.primary.background-hover` | semantic | oklch(0.4400 0.1502 256.00) (#0050a3) | brand, theme |\n| `color.action.primary.foreground` | semantic | oklch(1.0000 0.0000 0.00) (#fff) | theme |\n| `color.action.secondary.background` | semantic | oklch(1.0000 0.0000 0.00) (#fff) | theme |\n| `color.action.secondary.background-active` | semantic | oklch(0.9300 0.0036 260.00) (#e6e8ea) | theme |\n| `color.action.secondary.background-hover` | semantic | oklch(0.9700 0.0018 260.00) (#f4f5f6) | theme |\n| `color.action.secondary.border` | semantic | oklch(0.5200 0.1700 256.00) (#0e66c8) | brand, theme |\n| `color.action.secondary.foreground` | semantic | oklch(0.4400 0.1502 256.00) (#0050a3) | brand, theme |\n| `color.focus.ring` | semantic | oklch(0.5200 0.1700 256.00) (#0e66c8) | brand, theme |\n| `control.lg.gap` | shared (provisional) | 8px |  |\n| `control.lg.height` | shared (provisional) | 48px | density |\n| `control.lg.padding-block` | shared (provisional) | 8px |  |\n| `control.lg.padding-inline` | shared (provisional) | 20px | density |\n| `control.lg.radius` | shared (provisional) | 6px | brand |\n| `control.md.gap` | shared (provisional) | 8px | density |\n| `control.md.height` | shared (provisional) | 40px | density |\n| `control.md.padding-block` | shared (provisional) | 8px | density |\n| `control.md.padding-inline` | shared (provisional) | 16px | density |\n| `control.md.radius` | shared (provisional) | 6px | brand |\n| `control.sm.gap` | shared (provisional) | 6px | density |\n| `control.sm.height` | shared (provisional) | 32px | density |\n| `control.sm.padding-block` | shared (provisional) | 6px | density |\n| `control.sm.padding-inline` | shared (provisional) | 12px | density |\n| `control.sm.radius` | shared (provisional) | 6px | brand |\n| `focus.ring.offset` | semantic | 2px |  |\n| `focus.ring.width` | semantic | 2px |  |\n| `typography.label.lg` | semantic | 500 18px/1.5556 system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif; letter-spacing 0px | density |\n| `typography.label.md` | semantic | 500 16px/1.5 system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif; letter-spacing 0px | density |\n| `typography.label.sm` | semantic | 500 14px/1.4286 system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif; letter-spacing 0px | density |\n\n## Accessibility\n\n- Pattern: [button](https://www.w3.org/WAI/ARIA/apg/patterns/button/). Role: `button`. Accessible name: the `label` prop.\n- Enter or Space: `onPress`.\n- Focus: a tab stop; skipped while disabled.\n- disabled is announced with `aria-disabled`.\n- loading is announced with `aria-disabled`.\n- Contrast: text 4.5:1, non-text 3:1, checked for every row in every permutation by ds validate.\n\nTested by npm run test-storybook in each of: brand a, light theme; brand a, dark theme; brand b, light theme; brand b, dark theme; right to left, at the defaults; compact density, at the defaults. In each mode it checks:\n\n- axe-core, with the WCAG 2.0 to 2.2 A and AA rules, on every story\n- the contract on this page (role, name, keyboard, focus, and announced states), on the Accessibility story\n- in CI on Linux, each story's screenshot against its reference image\n\nLatest results: [CI on main](https://github.com/ben-averill/datum/actions/workflows/ci.yml?query=branch%3Amain).\n\n## Decisions\n\n- [ADR 046: One renderer and a recipe per role replace component templates, as an experiment](https://github.com/ben-averill/datum/blob/main/docs/decisions/046-one-renderer-and-a-recipe-per-role-in-place-of-component-templates.md) (Accepted)\n- [ADR 040: Agent skills are hand-written, with generated references, and every name they use is checked](https://github.com/ben-averill/datum/blob/main/docs/decisions/040-agent-skills-are-hand-written-with-generated-references-and-every-name-checked.md) (Accepted)\n- [ADR 029: A prop can be required with a boolean prop](https://github.com/ben-averill/datum/blob/main/docs/decisions/029-a-prop-can-be-required-with-a-boolean-prop.md) (Accepted)\n- [ADR 027: Two read-only subagents review what validation cannot judge](https://github.com/ben-averill/datum/blob/main/docs/decisions/027-two-read-only-subagents-review-what-validation-cannot-judge.md) (Accepted)\n- [ADR 019: Components follow the reading direction: logical CSS, checked when generated, with keyboard direction from React Aria's locale](https://github.com/ben-averill/datum/blob/main/docs/decisions/019-components-follow-the-reading-direction.md) (Accepted)\n- [ADR 014: Only props cross a component boundary, and foreground is the one value that carries into a child](https://github.com/ben-averill/datum/blob/main/docs/decisions/014-only-props-cross-a-component-boundary.md) (Accepted)\n- [ADR 005: A shared control tier of grouped plain tokens, admitted only when two components use it](https://github.com/ben-averill/datum/blob/main/docs/decisions/005-shared-control-tier.md) (Accepted)\n\n## Source\n\n- [Spec](https://github.com/ben-averill/datum/blob/main/specs/button/button.spec.yaml): `specs/button/button.spec.yaml`\n- [React component](https://github.com/ben-averill/datum/blob/main/packages/react/src/button/): `packages/react/src/button/`\n- [Resolved table](https://github.com/ben-averill/datum/blob/main/packages/specs/button.json): `packages/specs/button.json`\n- [Stories](https://github.com/ben-averill/datum/blob/main/stories/button.stories.tsx): `stories/button.stories.tsx`\n"})))()}var T;function E(){return(E=e((()=>{T=`<!-- Generated by ds generate from specs/icon/icon.spec.yaml (generators/docs/). Do not edit: change the spec or the generator, then run npm run generate. -->

# Icon

A symbol from the icon set, sized to sit beside text at the same size. It follows the text color around it unless a tone is set.

Status: draft. Category: Media.

\`\`\`tsx
import { Icon } from '@datum/react';

<Icon name="settings" />
\`\`\`

## Usage

Do:

- Give an icon that stands alone, with no text beside it, a label saying what it means.
- Set the size to the size of the text it sits beside.

Don't:

- Label an icon that repeats the text next to it; leave it decorative.
- Rely on an icon's color alone to carry meaning.

## Anatomy

| Part | What it is | Component | Shown when |
| --- | --- | --- | --- |
| \`glyph\` | The symbol, drawn as strokes in the foreground color. A glyph that points along the reading direction mirrors in right-to-left layouts; its entry in icons/icons.yaml says whether it does, so no prop sets it. |  | always |

## Props

| Prop | Type | Default | Required | Description |
| --- | --- | --- | --- | --- |
| \`name\` | \`IconName\` |  | yes | Which glyph to draw, by its name in icons/icons.yaml. |
| \`label\` | \`string\` |  |  | What the icon means, for an icon that stands alone. Without it the icon is decorative and hidden from assistive technology. |
| \`size\` | \`'sm' \\| 'md' \\| 'lg'\` | \`md\` |  | Matches the line height of text at the same size, so an icon beside a label lines up with it. |
| \`tone\` | \`'inherit' \\| 'default' \\| 'muted'\` | \`inherit\` |  | The color. inherit takes the foreground of the part the icon sits in, as inside a button; default and muted are for an icon on a surface of its own. |

## States

Rest only.

## Tokens

Each layer sets bindings over the ones before it.

| Layer | Part | Property | Token |
| --- | --- | --- | --- |
| Base | \`glyph\` | size | \`icon.size.{size}\` |
| Base | \`glyph\` | stroke-width | \`icon.stroke-width\` |
| tone: default | \`glyph\` | foreground | \`color.icon.default\` |
| tone: muted | \`glyph\` | foreground | \`color.icon.muted\` |

Values at the defaults (brand a, theme light, density comfortable). Every row and permutation is in the JSON beside this file.

| Token | Tier | Value | Changes with |
| --- | --- | --- | --- |
| \`color.icon.default\` | semantic | oklch(0.4400 0.0110 260.00) (#4f5359) | theme |
| \`color.icon.muted\` | semantic | oklch(0.6100 0.0120 260.00) (#7f838b) | theme |
| \`icon.size.lg\` | semantic | 28px | density |
| \`icon.size.md\` | semantic | 24px | density |
| \`icon.size.sm\` | semantic | 20px | density |
| \`icon.stroke-width\` | semantic | 2px |  |

## Accessibility

- Pattern: none. Role: \`img\`. Accessible name: the \`label\` prop.
- Contrast: non-text 3:1, checked for every row in every permutation by ds validate.

Tested by npm run test-storybook in each of: brand a, light theme; brand a, dark theme; brand b, light theme; brand b, dark theme; right to left, at the defaults; compact density, at the defaults. In each mode it checks:

- axe-core, with the WCAG 2.0 to 2.2 A and AA rules, on every story
- the contract on this page (role, name, keyboard, focus, and announced states), on the Accessibility story
- in CI on Linux, each story's screenshot against its reference image

Latest results: [CI on main](https://github.com/ben-averill/datum/actions/workflows/ci.yml?query=branch%3Amain).

## Decisions

- [ADR 046: One renderer and a recipe per role replace component templates, as an experiment](https://github.com/ben-averill/datum/blob/main/docs/decisions/046-one-renderer-and-a-recipe-per-role-in-place-of-component-templates.md) (Accepted)
- [ADR 040: Agent skills are hand-written, with generated references, and every name they use is checked](https://github.com/ben-averill/datum/blob/main/docs/decisions/040-agent-skills-are-hand-written-with-generated-references-and-every-name-checked.md) (Accepted)
- [ADR 019: Components follow the reading direction: logical CSS, checked when generated, with keyboard direction from React Aria's locale](https://github.com/ben-averill/datum/blob/main/docs/decisions/019-components-follow-the-reading-direction.md) (Accepted)
- [ADR 014: Only props cross a component boundary, and foreground is the one value that carries into a child](https://github.com/ben-averill/datum/blob/main/docs/decisions/014-only-props-cross-a-component-boundary.md) (Accepted)
- [ADR 011: Icon strokes keep one width at every size, set by the icon.stroke-width token](https://github.com/ben-averill/datum/blob/main/docs/decisions/011-icon-strokes-keep-one-width.md) (Accepted)
- [ADR 010: A glyph name is a prop of its own type, icon, checked against the icon set](https://github.com/ben-averill/datum/blob/main/docs/decisions/010-glyph-names-are-an-icon-prop-type.md) (Accepted)
- [ADR 009: The icon set is a foundation, and the Icon component lives in Components > Media](https://github.com/ben-averill/datum/blob/main/docs/decisions/009-icon-set-in-foundations.md) (Accepted)

## Source

- [Spec](https://github.com/ben-averill/datum/blob/main/specs/icon/icon.spec.yaml): \`specs/icon/icon.spec.yaml\`
- [React component](https://github.com/ben-averill/datum/blob/main/packages/react/src/icon/): \`packages/react/src/icon/\`
- [Resolved table](https://github.com/ben-averill/datum/blob/main/packages/specs/icon.json): \`packages/specs/icon.json\`
- [Stories](https://github.com/ben-averill/datum/blob/main/stories/icon.stories.tsx): \`stories/icon.stories.tsx\`
`})))()}var D;function O(){return(O=e((()=>{D=`{
  "version": 1,
  "release": "0.1.0",
  "name": "Datum",
  "description": "A small, unbranded design system. YAML specs and DTCG tokens are the only sources; React, Storybook, Figma, and docs are generated from them by the ds CLI. Color and type values are placeholders.",
  "links": {
    "llms": "llms.txt",
    "design": "DESIGN.md",
    "tokens": "packages/tokens/explorer.json",
    "icons": "packages/icons/icons.json",
    "playbooks": "packages/docs/playbooks.md",
    "migration": "packages/docs/migration.md",
    "agents": "AGENTS.md",
    "decisions": "docs/decisions/",
    "site": "https://ben-averill.github.io/datum/"
  },
  "axes": [
    {
      "name": "brand",
      "contexts": [
        "a",
        "b"
      ],
      "default": "a"
    },
    {
      "name": "theme",
      "contexts": [
        "light",
        "dark"
      ],
      "default": "light"
    },
    {
      "name": "density",
      "contexts": [
        "comfortable",
        "compact"
      ],
      "default": "comfortable"
    }
  ],
  "components": [
    {
      "name": "button",
      "title": "Button",
      "description": "Starts an action, such as saving a form or opening a dialog.",
      "status": "draft",
      "category": "actions",
      "component": "Button",
      "import": "import { Button } from '@datum/react';",
      "example": "<Button label=\\"Save\\" />",
      "props": [
        {
          "name": "emphasis",
          "type": "'primary' | 'secondary'",
          "default": "primary",
          "required": false,
          "description": "How much attention the button draws. Use one primary button per view; secondary for the actions beside it."
        },
        {
          "name": "size",
          "type": "'sm' | 'md' | 'lg'",
          "default": "md",
          "required": false,
          "description": "How large the button is, from its minimum height and padding to its text and icons. Match the size of the controls around it."
        },
        {
          "name": "label",
          "type": "string",
          "required": true,
          "description": "The text naming the action, a verb such as Save. It is also the accessible name."
        },
        {
          "name": "iconLeading",
          "type": "IconName",
          "required": false,
          "description": "A glyph to show before the label, reinforcing what the action does."
        },
        {
          "name": "iconTrailing",
          "type": "IconName",
          "required": false,
          "description": "A glyph to show after the label, such as a chevron for an action that opens something."
        },
        {
          "name": "disabled",
          "type": "boolean",
          "default": "false",
          "required": false,
          "state": "disabled",
          "description": "Prevents the action and shows the disabled state. A disabled button leaves the tab order, as a native disabled button does; say nearby what would enable it."
        },
        {
          "name": "loading",
          "type": "boolean",
          "default": "false",
          "required": false,
          "state": "loading",
          "description": "Shows that the action is in progress, with a spinner over the hidden content. The button keeps its width and focus, and ignores presses meanwhile; a loading submit button does not submit its form again, by press or by Enter in a field."
        },
        {
          "name": "loadingLabel",
          "type": "string",
          "required": false,
          "requiredWith": "loading",
          "description": "What is happening while loading, such as Saving, in the same language as the label. Required whenever loading may be true. It becomes the button's accessible name while loading, so a screen reader announces it when loading starts and the label when it ends, while the button has focus. When loading starts elsewhere, such as Enter in a form field, the app announces progress or the result in a live region."
        },
        {
          "name": "type",
          "type": "'button' | 'submit'",
          "default": "button",
          "required": false,
          "description": "What pressing it does inside a form. button runs only its own action; submit submits the form it is in, as Enter in a field also does."
        }
      ],
      "parts": [
        {
          "name": "container",
          "description": "The pressable surface that holds the other parts. The icons and label sit in a row in reading order; the spinner sits over them."
        },
        {
          "name": "icon-leading",
          "description": "An optional icon before the label.",
          "component": "Icon",
          "when": "iconLeading"
        },
        {
          "name": "label",
          "description": "The visible text naming the action. It stays on one line while there is room, and wraps when the text is enlarged or space runs out, so the button grows taller rather than clipping it."
        },
        {
          "name": "icon-trailing",
          "description": "An optional icon after the label.",
          "component": "Icon",
          "when": "iconTrailing"
        },
        {
          "name": "spinner",
          "description": "Shows that the action is in progress, centered over the icons and label, which stay in place but hidden so the button keeps its width. With a loading label, the spinner is named by it and the hidden content leaves the accessible name, so the button is announced by what is happening (Saving). If a platform cannot require the loading label and it is missing, the spinner is decorative and the name stays the label. Animated by each platform; it reduces to a still glyph when the reader asks for reduced motion.",
          "component": "Icon",
          "when": "loading"
        }
      ],
      "states": [
        "hover",
        "pressed",
        "focus-visible",
        "loading",
        "disabled"
      ],
      "events": [
        {
          "name": "onPress",
          "description": "The user activated the button, by pointer, touch, Enter, or Space.",
          "blockedBy": [
            "disabled",
            "loading"
          ]
        }
      ],
      "accessibility": {
        "pattern": "button",
        "role": "button",
        "name": "label",
        "keyboard": [
          {
            "keys": [
              "Enter",
              "Space"
            ],
            "fires": "onPress"
          }
        ],
        "focus": {
          "tabStop": true,
          "disabled": "skipped"
        },
        "announced": [
          {
            "state": "disabled",
            "attribute": "aria-disabled"
          },
          {
            "state": "loading",
            "attribute": "aria-disabled"
          }
        ]
      },
      "usage": {
        "do": [
          "Name the action with a verb, such as Save or Delete, in a word or two.",
          "Use one primary button per view, for the action most people take next; make the others secondary.",
          "Show loading while the action runs, rather than disabling the button.",
          "Write the loading label as the action in progress, such as Saving or Sending.",
          "When a form submits from a field, announce its progress or result in a live region; the button is announced only while it has focus.",
          "Use submit for the button that sends a form, so Enter in a field sends it too."
        ],
        "dont": [
          "Use a button to go to another page; use a link.",
          "Disable a button without saying nearby what would enable it.",
          "Put an icon on every button in a group; save icons for the ones they make easier to tell apart."
        ]
      },
      "bindings": [
        {
          "target": "container.background",
          "layers": [
            {
              "from": "base",
              "token": "color.action.{emphasis}.background"
            },
            {
              "from": "states.hover",
              "token": "color.action.{emphasis}.background-hover"
            },
            {
              "from": "states.pressed",
              "token": "color.action.{emphasis}.background-active"
            },
            {
              "from": "states.disabled",
              "token": "color.action.disabled.background"
            }
          ]
        },
        {
          "target": "container.foreground",
          "layers": [
            {
              "from": "base",
              "token": "color.action.{emphasis}.foreground"
            },
            {
              "from": "states.disabled",
              "token": "color.action.disabled.foreground"
            }
          ]
        },
        {
          "target": "container.min-height",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.height"
            }
          ]
        },
        {
          "target": "container.padding-inline",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.padding-inline"
            }
          ]
        },
        {
          "target": "container.padding-block",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.padding-block"
            }
          ]
        },
        {
          "target": "container.gap",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.gap"
            }
          ]
        },
        {
          "target": "container.radius",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.radius"
            }
          ]
        },
        {
          "target": "label.typography",
          "layers": [
            {
              "from": "base",
              "token": "typography.label.{size}"
            }
          ]
        },
        {
          "target": "container.border-color",
          "layers": [
            {
              "from": "variants.emphasis.secondary",
              "token": "color.action.secondary.border"
            },
            {
              "from": "states.disabled",
              "token": "color.action.disabled.border"
            }
          ]
        },
        {
          "target": "container.border-width",
          "layers": [
            {
              "from": "variants.emphasis.secondary",
              "token": "border.width.default"
            }
          ]
        },
        {
          "target": "container.focus-ring-color",
          "layers": [
            {
              "from": "states.focus-visible",
              "token": "color.focus.ring"
            }
          ]
        },
        {
          "target": "container.focus-ring-width",
          "layers": [
            {
              "from": "states.focus-visible",
              "token": "focus.ring.width"
            }
          ]
        },
        {
          "target": "container.focus-ring-offset",
          "layers": [
            {
              "from": "states.focus-visible",
              "token": "focus.ring.offset"
            }
          ]
        }
      ],
      "tokens": [
        "border.width.default",
        "color.action.disabled.background",
        "color.action.disabled.border",
        "color.action.disabled.foreground",
        "color.action.primary.background",
        "color.action.primary.background-active",
        "color.action.primary.background-hover",
        "color.action.primary.foreground",
        "color.action.secondary.background",
        "color.action.secondary.background-active",
        "color.action.secondary.background-hover",
        "color.action.secondary.border",
        "color.action.secondary.foreground",
        "color.focus.ring",
        "control.lg.gap",
        "control.lg.height",
        "control.lg.padding-block",
        "control.lg.padding-inline",
        "control.lg.radius",
        "control.md.gap",
        "control.md.height",
        "control.md.padding-block",
        "control.md.padding-inline",
        "control.md.radius",
        "control.sm.gap",
        "control.sm.height",
        "control.sm.padding-block",
        "control.sm.padding-inline",
        "control.sm.radius",
        "focus.ring.offset",
        "focus.ring.width",
        "typography.label.lg",
        "typography.label.md",
        "typography.label.sm"
      ],
      "links": {
        "docs": "packages/docs/button.md",
        "data": "packages/docs/button.json",
        "table": "packages/specs/button.json",
        "storybook": "Components/Actions/Button"
      }
    },
    {
      "name": "icon",
      "title": "Icon",
      "description": "A symbol from the icon set, sized to sit beside text at the same size. It follows the text color around it unless a tone is set.",
      "status": "draft",
      "category": "media",
      "component": "Icon",
      "import": "import { Icon } from '@datum/react';",
      "example": "<Icon name=\\"settings\\" />",
      "props": [
        {
          "name": "name",
          "type": "IconName",
          "required": true,
          "description": "Which glyph to draw, by its name in icons/icons.yaml."
        },
        {
          "name": "label",
          "type": "string",
          "required": false,
          "description": "What the icon means, for an icon that stands alone. Without it the icon is decorative and hidden from assistive technology."
        },
        {
          "name": "size",
          "type": "'sm' | 'md' | 'lg'",
          "default": "md",
          "required": false,
          "description": "Matches the line height of text at the same size, so an icon beside a label lines up with it."
        },
        {
          "name": "tone",
          "type": "'inherit' | 'default' | 'muted'",
          "default": "inherit",
          "required": false,
          "description": "The color. inherit takes the foreground of the part the icon sits in, as inside a button; default and muted are for an icon on a surface of its own."
        }
      ],
      "parts": [
        {
          "name": "glyph",
          "description": "The symbol, drawn as strokes in the foreground color. A glyph that points along the reading direction mirrors in right-to-left layouts; its entry in icons/icons.yaml says whether it does, so no prop sets it."
        }
      ],
      "states": [],
      "events": [],
      "accessibility": {
        "pattern": "none",
        "role": "img",
        "name": "label",
        "keyboard": [],
        "announced": []
      },
      "usage": {
        "do": [
          "Give an icon that stands alone, with no text beside it, a label saying what it means.",
          "Set the size to the size of the text it sits beside."
        ],
        "dont": [
          "Label an icon that repeats the text next to it; leave it decorative.",
          "Rely on an icon's color alone to carry meaning."
        ]
      },
      "bindings": [
        {
          "target": "glyph.size",
          "layers": [
            {
              "from": "base",
              "token": "icon.size.{size}"
            }
          ]
        },
        {
          "target": "glyph.stroke-width",
          "layers": [
            {
              "from": "base",
              "token": "icon.stroke-width"
            }
          ]
        },
        {
          "target": "glyph.foreground",
          "layers": [
            {
              "from": "variants.tone.default",
              "token": "color.icon.default"
            },
            {
              "from": "variants.tone.muted",
              "token": "color.icon.muted"
            }
          ]
        }
      ],
      "tokens": [
        "color.icon.default",
        "color.icon.muted",
        "icon.size.lg",
        "icon.size.md",
        "icon.size.sm",
        "icon.stroke-width"
      ],
      "links": {
        "docs": "packages/docs/icon.md",
        "data": "packages/docs/icon.json",
        "table": "packages/specs/icon.json",
        "storybook": "Components/Media/Icon"
      }
    }
  ],
  "tokens": [
    {
      "path": "border.width.default",
      "cssVar": "--border-width-default",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "border.width.strong",
      "cssVar": "--border-width-strong",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.sm",
      "cssVar": "--radius-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.md",
      "cssVar": "--radius-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.lg",
      "cssVar": "--radius-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.full",
      "cssVar": "--radius-full",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "focus.ring.width",
      "cssVar": "--focus-ring-width",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "focus.ring.offset",
      "cssVar": "--focus-ring-offset",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "icon.size.sm",
      "cssVar": "--icon-size-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "icon.size.md",
      "cssVar": "--icon-size-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "icon.size.lg",
      "cssVar": "--icon-size-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "icon.stroke-width",
      "cssVar": "--icon-stroke-width",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "typography.body.sm",
      "cssVar": "--typography-body-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.body.md",
      "cssVar": "--typography-body-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.body.lg",
      "cssVar": "--typography-body-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.label.sm",
      "cssVar": "--typography-label-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "typography.label.md",
      "cssVar": "--typography-label-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "typography.label.lg",
      "cssVar": "--typography-label-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "typography.heading.sm",
      "cssVar": "--typography-heading-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "brand"
      ],
      "boundBy": []
    },
    {
      "path": "typography.heading.md",
      "cssVar": "--typography-heading-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "brand"
      ],
      "boundBy": []
    },
    {
      "path": "typography.heading.lg",
      "cssVar": "--typography-heading-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "brand"
      ],
      "boundBy": []
    },
    {
      "path": "typography.code.sm",
      "cssVar": "--typography-code-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.code.md",
      "cssVar": "--typography-code-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.code.lg",
      "cssVar": "--typography-code-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "container.sm",
      "cssVar": "--container-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "container.md",
      "cssVar": "--container-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "container.lg",
      "cssVar": "--container-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "color.surface.default",
      "cssVar": "--color-surface-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.surface.raised",
      "cssVar": "--color-surface-raised",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.surface.sunken",
      "cssVar": "--color-surface-sunken",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.surface.inverse",
      "cssVar": "--color-surface-inverse",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.text.default",
      "cssVar": "--color-text-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        },
        {
          "against": "color.surface.sunken",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.muted",
      "cssVar": "--color-text-muted",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.inverse",
      "cssVar": "--color-text-inverse",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.inverse",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.link",
      "cssVar": "--color-text-link",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.disabled",
      "cssVar": "--color-text-disabled",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.text.success",
      "cssVar": "--color-text-success",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.danger",
      "cssVar": "--color-text-danger",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.warning",
      "cssVar": "--color-text-warning",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.icon.default",
      "cssVar": "--color-icon-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        },
        {
          "against": "color.surface.raised",
          "min": 3
        }
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "color.icon.muted",
      "cssVar": "--color-icon-muted",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        }
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "color.border.default",
      "cssVar": "--color-border-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.border.strong",
      "cssVar": "--color-border-strong",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.action.primary.background",
      "cssVar": "--color-action-primary-background",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.primary.background-hover",
      "cssVar": "--color-action-primary-background-hover",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.primary.background-active",
      "cssVar": "--color-action-primary-background-active",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.primary.foreground",
      "cssVar": "--color-action-primary-foreground",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.action.primary.background",
          "min": 4.5
        },
        {
          "against": "color.action.primary.background-hover",
          "min": 4.5
        },
        {
          "against": "color.action.primary.background-active",
          "min": 4.5
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.background",
      "cssVar": "--color-action-secondary-background",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.background-hover",
      "cssVar": "--color-action-secondary-background-hover",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.background-active",
      "cssVar": "--color-action-secondary-background-active",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.border",
      "cssVar": "--color-action-secondary-border",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.foreground",
      "cssVar": "--color-action-secondary-foreground",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.action.secondary.background",
          "min": 4.5
        },
        {
          "against": "color.action.secondary.background-hover",
          "min": 4.5
        },
        {
          "against": "color.action.secondary.background-active",
          "min": 4.5
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.disabled.background",
      "cssVar": "--color-action-disabled-background",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.disabled.foreground",
      "cssVar": "--color-action-disabled-foreground",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.disabled.border",
      "cssVar": "--color-action-disabled-border",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.focus.ring",
      "cssVar": "--color-focus-ring",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        },
        {
          "against": "color.surface.raised",
          "min": 3
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "space.2xs",
      "cssVar": "--space-2xs",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.xs",
      "cssVar": "--space-xs",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.sm",
      "cssVar": "--space-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.md",
      "cssVar": "--space-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.lg",
      "cssVar": "--space-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.xl",
      "cssVar": "--space-xl",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.2xl",
      "cssVar": "--space-2xl",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.sm.font-size",
      "cssVar": "--type-sm-font-size",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.sm.line-height",
      "cssVar": "--type-sm-line-height",
      "type": "number",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.sm.leading",
      "cssVar": "--type-sm-leading",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.md.font-size",
      "cssVar": "--type-md-font-size",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.md.line-height",
      "cssVar": "--type-md-line-height",
      "type": "number",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.md.leading",
      "cssVar": "--type-md-leading",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.lg.font-size",
      "cssVar": "--type-lg-font-size",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.lg.line-height",
      "cssVar": "--type-lg-line-height",
      "type": "number",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.lg.leading",
      "cssVar": "--type-lg-leading",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.sm.height",
      "cssVar": "--control-sm-height",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.padding-inline",
      "cssVar": "--control-sm-padding-inline",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.padding-block",
      "cssVar": "--control-sm-padding-block",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.gap",
      "cssVar": "--control-sm-gap",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.font-size",
      "cssVar": "--control-sm-font-size",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.sm.radius",
      "cssVar": "--control-sm-radius",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "brand"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.height",
      "cssVar": "--control-md-height",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.padding-inline",
      "cssVar": "--control-md-padding-inline",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.padding-block",
      "cssVar": "--control-md-padding-block",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.gap",
      "cssVar": "--control-md-gap",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.font-size",
      "cssVar": "--control-md-font-size",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.md.radius",
      "cssVar": "--control-md-radius",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "brand"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.height",
      "cssVar": "--control-lg-height",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.padding-inline",
      "cssVar": "--control-lg-padding-inline",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.padding-block",
      "cssVar": "--control-lg-padding-block",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.gap",
      "cssVar": "--control-lg-gap",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.font-size",
      "cssVar": "--control-lg-font-size",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.lg.radius",
      "cssVar": "--control-lg-radius",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "brand"
      ],
      "boundBy": [
        "button"
      ]
    }
  ],
  "icons": [
    {
      "name": "arrow-left",
      "mirror": true
    },
    {
      "name": "arrow-right",
      "mirror": true
    },
    {
      "name": "check",
      "mirror": false
    },
    {
      "name": "chevron-down",
      "mirror": false
    },
    {
      "name": "chevron-left",
      "mirror": true
    },
    {
      "name": "chevron-right",
      "mirror": true
    },
    {
      "name": "chevron-up",
      "mirror": false
    },
    {
      "name": "circle-check",
      "mirror": false
    },
    {
      "name": "circle-exclamation-point",
      "mirror": false
    },
    {
      "name": "copy",
      "mirror": false
    },
    {
      "name": "external-link",
      "mirror": false
    },
    {
      "name": "eye",
      "mirror": false
    },
    {
      "name": "eye-off",
      "mirror": false
    },
    {
      "name": "house",
      "mirror": false
    },
    {
      "name": "info",
      "mirror": false
    },
    {
      "name": "loader-circle",
      "mirror": false
    },
    {
      "name": "log-out",
      "mirror": true
    },
    {
      "name": "menu",
      "mirror": false
    },
    {
      "name": "minus",
      "mirror": false
    },
    {
      "name": "plus",
      "mirror": false
    },
    {
      "name": "redo-2",
      "mirror": true
    },
    {
      "name": "search",
      "mirror": false
    },
    {
      "name": "settings",
      "mirror": false
    },
    {
      "name": "trash",
      "mirror": false
    },
    {
      "name": "triangle-exclamation-point",
      "mirror": false
    },
    {
      "name": "undo-2",
      "mirror": true
    },
    {
      "name": "user",
      "mirror": false
    },
    {
      "name": "x",
      "mirror": false
    }
  ],
  "playbooks": [
    {
      "id": "edit-token",
      "title": "Edit a token value",
      "bump": "Patch or minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#edit-token"
    },
    {
      "id": "add-token",
      "title": "Add a token",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#add-token"
    },
    {
      "id": "add-component",
      "title": "Add a component",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#add-component"
    },
    {
      "id": "add-variant",
      "title": "Add a variant or state",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#add-variant"
    },
    {
      "id": "deprecate",
      "title": "Deprecate a token, component, prop, value, or icon",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#deprecate"
    },
    {
      "id": "rename",
      "title": "Rename",
      "bump": "Minor, then major on removal",
      "needs": [],
      "link": "packages/docs/playbooks.md#rename"
    },
    {
      "id": "remove",
      "title": "Remove",
      "bump": "Major",
      "needs": [],
      "link": "packages/docs/playbooks.md#remove"
    },
    {
      "id": "change-pipeline",
      "title": "Change the pipeline itself",
      "bump": "Depends on output impact",
      "needs": [],
      "link": "packages/docs/playbooks.md#change-pipeline"
    }
  ],
  "skills": [
    {
      "name": "datum-buttons",
      "description": "Choose and write Datum buttons, deciding button or link, primary or secondary emphasis, size, icons, loading or disabled, and submit. Use when adding, reviewing, or changing an action in a UI built with Datum.",
      "link": "skills/datum-buttons/SKILL.md"
    },
    {
      "name": "datum-review",
      "description": "Review UI code built with the Datum design system against each component's usage guidance, its accessibility contract, and DESIGN.md's rules, reporting each finding as must, should, or consider with a fix. Use when asked to review, audit, or check a screen, component, or pull request that uses Datum.",
      "link": "skills/datum-review/SKILL.md"
    },
    {
      "name": "datum-setup",
      "description": "Set up the Datum design system in a React project, with its tokens and component styles, its brand, theme, and density, and its design context. Use when adding Datum to a project, when Datum components render unstyled, or when switching a brand, theme, or density.",
      "link": "skills/datum-setup/SKILL.md"
    }
  ]
}
`})))()}var k;function A(){return(A=e((()=>{k=`---
version: alpha
name: "Datum, brand a"
description: "A small, unbranded design system. YAML specs and DTCG tokens are the only sources; React, Storybook, Figma, and docs are generated from them by the ds CLI. Color and type values are placeholders. This file is brand a at the default density, with light and dark colors."
omitted:
  - section: motion
    reason: "Datum defines no motion tokens yet; components animate only through their states."
colors:
  primary: "{colors.light.action-primary-background}"
  light:
    surface-default: "#fff"
    surface-raised: "#f4f5f6"
    surface-sunken: "#e6e8ea"
    surface-inverse: "#1d1f23"
    text-default: "#1d1f23"
    text-muted: "#656970"
    text-inverse: "#f4f5f6"
    text-link: "#0e66c8"
    text-disabled: "#9a9fa5"
    text-success: "#00642b"
    text-danger: "#9e000e"
    text-warning: "#704a00"
    icon-default: "#4f5359"
    icon-muted: "#7f838b"
    border-default: "#d2d4d9"
    border-strong: "#7f838b"
    action-primary-background: "#0e66c8"
    action-primary-background-hover: "#0050a3"
    action-primary-background-active: "#003672"
    action-primary-foreground: "#fff"
    action-secondary-background: "#fff"
    action-secondary-background-hover: "#f4f5f6"
    action-secondary-background-active: "#e6e8ea"
    action-secondary-border: "#0e66c8"
    action-secondary-foreground: "#0050a3"
    action-disabled-background: "#e6e8ea"
    action-disabled-foreground: "#9a9fa5"
    action-disabled-border: "#d2d4d9"
    focus-ring: "#0e66c8"
  dark:
    surface-default: "#0e0f12"
    surface-raised: "#1d1f23"
    surface-sunken: "#000"
    surface-inverse: "#f4f5f6"
    text-default: "#f4f5f6"
    text-muted: "#9a9fa5"
    text-inverse: "#1d1f23"
    text-link: "#92c1ff"
    text-disabled: "#656970"
    text-success: "#83d494"
    text-danger: "#ffa196"
    text-warning: "#ebb25f"
    icon-default: "#d2d4d9"
    icon-muted: "#9a9fa5"
    border-default: "#35383d"
    border-strong: "#9a9fa5"
    action-primary-background: "#92c1ff"
    action-primary-background-hover: "#5a9ffb"
    action-primary-background-active: "#b9d7ff"
    action-primary-foreground: "#0e0f12"
    action-secondary-background: "#0e0f12"
    action-secondary-background-hover: "#1d1f23"
    action-secondary-background-active: "#35383d"
    action-secondary-border: "#92c1ff"
    action-secondary-foreground: "#92c1ff"
    action-disabled-background: "#35383d"
    action-disabled-foreground: "#656970"
    action-disabled-border: "#35383d"
    focus-ring: "#92c1ff"
typography:
  body-sm:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "1.4286"
    letterSpacing: "0px"
  body-md:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "1.5"
    letterSpacing: "0px"
  body-lg:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: "1.5556"
    letterSpacing: "0px"
  label-sm:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "1.4286"
    letterSpacing: "0px"
  label-md:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: "1.5"
    letterSpacing: "0px"
  label-lg:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 500
    lineHeight: "1.5556"
    letterSpacing: "0px"
  heading-sm:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: "1.4"
    letterSpacing: "-0.25px"
  heading-md:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: "1.3334"
    letterSpacing: "-0.25px"
  heading-lg:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: "1.2"
    letterSpacing: "-0.25px"
  code-sm:
    fontFamily: "ui-monospace, Roboto Mono, SFMono-Regular, Menlo, Consolas, Cascadia Code, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "1.4286"
    letterSpacing: "0px"
  code-md:
    fontFamily: "ui-monospace, Roboto Mono, SFMono-Regular, Menlo, Consolas, Cascadia Code, monospace"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "1.5"
    letterSpacing: "0px"
  code-lg:
    fontFamily: "ui-monospace, Roboto Mono, SFMono-Regular, Menlo, Consolas, Cascadia Code, monospace"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: "1.5556"
    letterSpacing: "0px"
rounded:
  sm: "4px"
  md: "6px"
  lg: "12px"
  full: "999px"
  control:
    sm: "6px"
    md: "6px"
    lg: "6px"
spacing:
  2xs: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  control:
    sm-height: "32px"
    sm-padding-inline: "12px"
    sm-padding-block: "6px"
    sm-gap: "6px"
    sm-font-size: "14px"
    md-height: "40px"
    md-padding-inline: "16px"
    md-padding-block: "8px"
    md-gap: "8px"
    md-font-size: "16px"
    lg-height: "48px"
    lg-padding-inline: "20px"
    lg-padding-block: "8px"
    lg-gap: "8px"
    lg-font-size: "18px"
  icon:
    size-sm: "20px"
    size-md: "24px"
    size-lg: "28px"
    stroke-width: "2px"
components:
  button-primary:
    backgroundColor: "{colors.light.action-primary-background}"
    textColor: "{colors.light.action-primary-foreground}"
    height: "{spacing.control.md-height}"
    padding: "{spacing.control.md-padding-inline}"
    rounded: "{rounded.control.md}"
    typography: "{typography.label-md}"
  button-primary-hover:
    backgroundColor: "{colors.light.action-primary-background-hover}"
  button-primary-pressed:
    backgroundColor: "{colors.light.action-primary-background-active}"
  button-primary-disabled:
    backgroundColor: "{colors.light.action-disabled-background}"
    textColor: "{colors.light.action-disabled-foreground}"
  button-secondary:
    backgroundColor: "{colors.light.action-secondary-background}"
    textColor: "{colors.light.action-secondary-foreground}"
    height: "{spacing.control.md-height}"
    padding: "{spacing.control.md-padding-inline}"
    rounded: "{rounded.control.md}"
    typography: "{typography.label-md}"
  button-secondary-hover:
    backgroundColor: "{colors.light.action-secondary-background-hover}"
  button-secondary-pressed:
    backgroundColor: "{colors.light.action-secondary-background-active}"
  button-secondary-disabled:
    backgroundColor: "{colors.light.action-disabled-background}"
    textColor: "{colors.light.action-disabled-foreground}"
  button-sm:
    height: "{spacing.control.sm-height}"
    padding: "{spacing.control.sm-padding-inline}"
    rounded: "{rounded.control.sm}"
    typography: "{typography.label-sm}"
  button-md:
    height: "{spacing.control.md-height}"
    padding: "{spacing.control.md-padding-inline}"
    rounded: "{rounded.control.md}"
    typography: "{typography.label-md}"
  button-lg:
    height: "{spacing.control.lg-height}"
    padding: "{spacing.control.lg-padding-inline}"
    rounded: "{rounded.control.lg}"
    typography: "{typography.label-lg}"
  icon-inherit:
    size: "{spacing.icon.size-md}"
  icon-default:
    size: "{spacing.icon.size-md}"
    textColor: "{colors.light.icon-default}"
  icon-muted:
    size: "{spacing.icon.size-md}"
    textColor: "{colors.light.icon-muted}"
  icon-sm:
    size: "{spacing.icon.size-sm}"
  icon-md:
    size: "{spacing.icon.size-md}"
  icon-lg:
    size: "{spacing.icon.size-lg}"
---

# Datum: brand a

Generated by ds generate from the tokens and the component specs (ADR 039). Do not edit: change the sources, then run npm run generate. The other brands' files are in [brand b](https://github.com/ben-averill/datum/blob/main/packages/design/b/DESIGN.md); the machine-readable index is [the manifest](manifest.json).

## Overview

Datum is an unbranded, spec-driven design system, built to be forked: a template for trying design system pipelines and architectures. Its YAML specs and DTCG tokens are the only sources, and React, Storybook, Figma, and docs are generated from them.

This file describes brand a, one of 2 placeholder brands (a, b). Every hue, type family, and radius here is a placeholder that a fork replaces. What carries over is the structure: the token tiers, the brand, theme, and density axes, and the rules under Do's and Don'ts.

- **Brand and style:** a template default. No personality, audience, or mood has been chosen; when a fork chooses one, it belongs here, written in the sources.
- **Feel:** neutral and functional, with one accent color for actions and 2 densities (comfortable and compact).

## Colors

Colors are semantic roles, never raw palette steps: surface (4), text (8), icon (2), border (2), action (12), focus (1). Each role has a light and a dark value, under \`colors.light\` and \`colors.dark\`; \`primary\` is the primary action background. The values are oklch placeholders derived from one hue per brand, written here as sRGB hex.

14 foreground colors declare the surfaces they must stand apart from, and \`ds validate\` checks each pair in every brand and theme.

## Typography

12 composites in four roles: body, label, heading, and code, each in sm, md, and lg. Families are system font stacks (2 in this brand), placeholders for a fork's type. Headings keep their size in both densities; body, label, and control text step down one size in compact.

## Layout

Spacing is a scale from \`space.2xs\` to \`space.2xl\` at the comfortable density; compact tightens it. Controls share one sizing group, \`control.{sm,md,lg}\` (height, padding, gap, radius), so a button and a future input line up. Components that fill their container may respond to its width at \`container.sm\`, \`container.md\`, and \`container.lg\`.

## Elevation & Depth

There are no shadow tokens. Hierarchy comes from three surfaces, \`surface.default\`, \`surface.raised\`, and \`surface.sunken\`, and from borders: a part with a border must stand apart from every surface by its border or its background.

## Shapes

Corners come from \`rounded\` (sm, md, lg, full); controls take theirs from \`rounded.control\`, one per control size, which each brand maps to its own step.

## Voice & Content Strategy

A template default: no tone of voice has been chosen. The rules that exist are per component, in each spec's usage guidance, such as naming a button's action with a verb. Interface copy in sentence case.

## Components

### Button

Starts an action, such as saving a form or opening a dialog. \`import { Button } from '@datum/react';\`

Recipes: the \`button-*\` keys under \`components\`, one per variant and state at the default size, and one per size. The full API, every resolved row, and the accessibility contract are on [its docs page](button.md).

### Icon

A symbol from the icon set, sized to sit beside text at the same size. It follows the text color around it unless a tone is set. \`import { Icon } from '@datum/react';\`

Recipes: the \`icon-*\` keys under \`components\`, one per variant and state at the default size, and one per size. The full API, every resolved row, and the accessibility contract are on [its docs page](icon.md).

## Do's and Don'ts

- Components MUST bind semantic or shared tokens (\`color.*\`, \`typography.*\`, \`space.*\`, \`radius.*\`, \`control.*\`, and the rest), never palette, dimension, font, or brand tokens.
- Text MUST meet 4.5:1 against its surface, and borders, icons, and focus rings 3:1, in every brand and theme; disabled states are exempt.
- Hover, pressed, and focus-visible are states the component shows on its own; they MUST NOT be props.
- A value that differs between brands, themes, or densities MUST come from a token, so switching \`data-brand\`, \`data-theme\`, or \`data-density\` changes it.
- A new shared-tier group (such as \`control\`) SHOULD be used by at least two components.
- Do (button): Name the action with a verb, such as Save or Delete, in a word or two.
- Do (button): Use one primary button per view, for the action most people take next; make the others secondary.
- Do (button): Show loading while the action runs, rather than disabling the button.
- Do (button): Write the loading label as the action in progress, such as Saving or Sending.
- Do (button): When a form submits from a field, announce its progress or result in a live region; the button is announced only while it has focus.
- Do (button): Use submit for the button that sends a form, so Enter in a field sends it too.
- Don't (button): Use a button to go to another page; use a link.
- Don't (button): Disable a button without saying nearby what would enable it.
- Don't (button): Put an icon on every button in a group; save icons for the ones they make easier to tell apart.
- Do (icon): Give an icon that stands alone, with no text beside it, a label saying what it means.
- Do (icon): Set the size to the size of the text it sits beside.
- Don't (icon): Label an icon that repeats the text next to it; leave it decorative.
- Don't (icon): Rely on an icon's color alone to carry meaning.

## Accessibility

Every component follows a WAI-ARIA Authoring Practices pattern, named in its spec. Every story is tested in each brand and theme, right to left, and compact, with axe-core, and each component's accessibility contract (role, name, keys, focus, announced states) is checked on the rendered component.

## Icons

28 Lucide glyphs; 7 mirror in right-to-left layouts (arrow-left, arrow-right, chevron-left, chevron-right, log-out, redo-2, undo-2). Icons take their size from \`spacing.icon\`, matching the line height of text at the same size, and follow the text color unless given a tone. The set is in [icons.json](https://github.com/ben-averill/datum/blob/main/packages/icons/icons.json).

## Axes

- **brand:** a, b (default a). Set \`data-brand\` on any element; nested regions work in any order.
- **theme:** light, dark (default light). Set \`data-theme\` on any element; nested regions work in any order.
- **density:** comfortable, compact (default comfortable). Set \`data-density\` on any element; nested regions work in any order.

Every value in every combination is in [the token data](https://github.com/ben-averill/datum/blob/main/packages/tokens/explorer.json).
`})))()}var j;function M(){return(M=e((()=>{j="# Generated: do not edit\n\nEvery file here is copied by `ds generate` from Datum's generated docs, for the `datum-setup` skill that links\nit (ADR 040). Links to the other files here stay local; any other link points at the file in the repository.\nChange the source, the spec, the tokens, or the generator, then run `npm run generate`; never edit these by hand.\n\n- `manifest.json`: from `packages/manifest/manifest.json`\n- `DESIGN.md`: from `DESIGN.md`\n- `button.md`: from `packages/docs/button.md`\n- `icon.md`: from `packages/docs/icon.md`\n"})))()}var N;function P(){return(P=e((()=>{N="<!-- Generated by ds generate from specs/button/button.spec.yaml (generators/docs/). Do not edit: change the spec or the generator, then run npm run generate. -->\n\n# Button\n\nStarts an action, such as saving a form or opening a dialog.\n\nStatus: draft. Category: Actions.\n\n```tsx\nimport { Button } from '@datum/react';\n\n<Button label=\"Save\" />\n```\n\n## Usage\n\nDo:\n\n- Name the action with a verb, such as Save or Delete, in a word or two.\n- Use one primary button per view, for the action most people take next; make the others secondary.\n- Show loading while the action runs, rather than disabling the button.\n- Write the loading label as the action in progress, such as Saving or Sending.\n- When a form submits from a field, announce its progress or result in a live region; the button is announced only while it has focus.\n- Use submit for the button that sends a form, so Enter in a field sends it too.\n\nDon't:\n\n- Use a button to go to another page; use a link.\n- Disable a button without saying nearby what would enable it.\n- Put an icon on every button in a group; save icons for the ones they make easier to tell apart.\n\n## Anatomy\n\n| Part | What it is | Component | Shown when |\n| --- | --- | --- | --- |\n| `container` | The pressable surface that holds the other parts. The icons and label sit in a row in reading order; the spinner sits over them. |  | always |\n| `icon-leading` | An optional icon before the label. | Icon | `iconLeading` |\n| `label` | The visible text naming the action. It stays on one line while there is room, and wraps when the text is enlarged or space runs out, so the button grows taller rather than clipping it. |  | always |\n| `icon-trailing` | An optional icon after the label. | Icon | `iconTrailing` |\n| `spinner` | Shows that the action is in progress, centered over the icons and label, which stay in place but hidden so the button keeps its width. With a loading label, the spinner is named by it and the hidden content leaves the accessible name, so the button is announced by what is happening (Saving). If a platform cannot require the loading label and it is missing, the spinner is decorative and the name stays the label. Animated by each platform; it reduces to a still glyph when the reader asks for reduced motion. | Icon | `loading` |\n\n## Props\n\n| Prop | Type | Default | Required | Description |\n| --- | --- | --- | --- | --- |\n| `emphasis` | `'primary' \\| 'secondary'` | `primary` |  | How much attention the button draws. Use one primary button per view; secondary for the actions beside it. |\n| `size` | `'sm' \\| 'md' \\| 'lg'` | `md` |  | How large the button is, from its minimum height and padding to its text and icons. Match the size of the controls around it. |\n| `label` | `string` |  | yes | The text naming the action, a verb such as Save. It is also the accessible name. |\n| `iconLeading` | `IconName` |  |  | A glyph to show before the label, reinforcing what the action does. |\n| `iconTrailing` | `IconName` |  |  | A glyph to show after the label, such as a chevron for an action that opens something. |\n| `disabled` | `boolean` | `false` |  | Prevents the action and shows the disabled state. A disabled button leaves the tab order, as a native disabled button does; say nearby what would enable it. |\n| `loading` | `boolean` | `false` |  | Shows that the action is in progress, with a spinner over the hidden content. The button keeps its width and focus, and ignores presses meanwhile; a loading submit button does not submit its form again, by press or by Enter in a field. |\n| `loadingLabel` | `string` |  | with `loading` | What is happening while loading, such as Saving, in the same language as the label. Required whenever loading may be true. It becomes the button's accessible name while loading, so a screen reader announces it when loading starts and the label when it ends, while the button has focus. When loading starts elsewhere, such as Enter in a form field, the app announces progress or the result in a live region. |\n| `type` | `'button' \\| 'submit'` | `button` |  | What pressing it does inside a form. button runs only its own action; submit submits the form it is in, as Enter in a field also does. |\n\n### Events\n\n| Event | Description | Not fired while |\n| --- | --- | --- |\n| `onPress` | The user activated the button, by pointer, touch, Enter, or Space. | disabled, loading |\n\n## States\n\nBesides rest: hover, pressed, focus-visible, loading, disabled. A later state wins where several apply.\n\n## Tokens\n\nEach layer sets bindings over the ones before it.\n\n| Layer | Part | Property | Token |\n| --- | --- | --- | --- |\n| Base | `container` | background | `color.action.{emphasis}.background` |\n| Base | `container` | foreground | `color.action.{emphasis}.foreground` |\n| Base | `container` | min-height | `control.{size}.height` |\n| Base | `container` | padding-inline | `control.{size}.padding-inline` |\n| Base | `container` | padding-block | `control.{size}.padding-block` |\n| Base | `container` | gap | `control.{size}.gap` |\n| Base | `container` | radius | `control.{size}.radius` |\n| Base | `label` | typography | `typography.label.{size}` |\n| emphasis: secondary | `container` | border-color | `color.action.secondary.border` |\n| emphasis: secondary | `container` | border-width | `border.width.default` |\n| hover state | `container` | background | `color.action.{emphasis}.background-hover` |\n| pressed state | `container` | background | `color.action.{emphasis}.background-active` |\n| focus-visible state | `container` | focus-ring-color | `color.focus.ring` |\n| focus-visible state | `container` | focus-ring-width | `focus.ring.width` |\n| focus-visible state | `container` | focus-ring-offset | `focus.ring.offset` |\n| disabled state | `container` | background | `color.action.disabled.background` |\n| disabled state | `container` | border-color | `color.action.disabled.border` |\n| disabled state | `container` | foreground | `color.action.disabled.foreground` |\n\nValues at the defaults (brand a, theme light, density comfortable). Every row and permutation is in the JSON beside this file.\n\n| Token | Tier | Value | Changes with |\n| --- | --- | --- | --- |\n| `border.width.default` | semantic | 1px |  |\n| `color.action.disabled.background` | semantic | oklch(0.9300 0.0036 260.00) (#e6e8ea) | theme |\n| `color.action.disabled.border` | semantic | oklch(0.8700 0.0066 260.00) (#d2d4d9) | theme |\n| `color.action.disabled.foreground` | semantic | oklch(0.7000 0.0108 260.00) (#9a9fa5) | theme |\n| `color.action.primary.background` | semantic | oklch(0.5200 0.1700 256.00) (#0e66c8) | brand, theme |\n| `color.action.primary.background-active` | semantic | oklch(0.3400 0.1161 256.00) (#003672) | brand, theme |\n| `color.action.primary.background-hover` | semantic | oklch(0.4400 0.1502 256.00) (#0050a3) | brand, theme |\n| `color.action.primary.foreground` | semantic | oklch(1.0000 0.0000 0.00) (#fff) | theme |\n| `color.action.secondary.background` | semantic | oklch(1.0000 0.0000 0.00) (#fff) | theme |\n| `color.action.secondary.background-active` | semantic | oklch(0.9300 0.0036 260.00) (#e6e8ea) | theme |\n| `color.action.secondary.background-hover` | semantic | oklch(0.9700 0.0018 260.00) (#f4f5f6) | theme |\n| `color.action.secondary.border` | semantic | oklch(0.5200 0.1700 256.00) (#0e66c8) | brand, theme |\n| `color.action.secondary.foreground` | semantic | oklch(0.4400 0.1502 256.00) (#0050a3) | brand, theme |\n| `color.focus.ring` | semantic | oklch(0.5200 0.1700 256.00) (#0e66c8) | brand, theme |\n| `control.lg.gap` | shared (provisional) | 8px |  |\n| `control.lg.height` | shared (provisional) | 48px | density |\n| `control.lg.padding-block` | shared (provisional) | 8px |  |\n| `control.lg.padding-inline` | shared (provisional) | 20px | density |\n| `control.lg.radius` | shared (provisional) | 6px | brand |\n| `control.md.gap` | shared (provisional) | 8px | density |\n| `control.md.height` | shared (provisional) | 40px | density |\n| `control.md.padding-block` | shared (provisional) | 8px | density |\n| `control.md.padding-inline` | shared (provisional) | 16px | density |\n| `control.md.radius` | shared (provisional) | 6px | brand |\n| `control.sm.gap` | shared (provisional) | 6px | density |\n| `control.sm.height` | shared (provisional) | 32px | density |\n| `control.sm.padding-block` | shared (provisional) | 6px | density |\n| `control.sm.padding-inline` | shared (provisional) | 12px | density |\n| `control.sm.radius` | shared (provisional) | 6px | brand |\n| `focus.ring.offset` | semantic | 2px |  |\n| `focus.ring.width` | semantic | 2px |  |\n| `typography.label.lg` | semantic | 500 18px/1.5556 system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif; letter-spacing 0px | density |\n| `typography.label.md` | semantic | 500 16px/1.5 system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif; letter-spacing 0px | density |\n| `typography.label.sm` | semantic | 500 14px/1.4286 system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif; letter-spacing 0px | density |\n\n## Accessibility\n\n- Pattern: [button](https://www.w3.org/WAI/ARIA/apg/patterns/button/). Role: `button`. Accessible name: the `label` prop.\n- Enter or Space: `onPress`.\n- Focus: a tab stop; skipped while disabled.\n- disabled is announced with `aria-disabled`.\n- loading is announced with `aria-disabled`.\n- Contrast: text 4.5:1, non-text 3:1, checked for every row in every permutation by ds validate.\n\nTested by npm run test-storybook in each of: brand a, light theme; brand a, dark theme; brand b, light theme; brand b, dark theme; right to left, at the defaults; compact density, at the defaults. In each mode it checks:\n\n- axe-core, with the WCAG 2.0 to 2.2 A and AA rules, on every story\n- the contract on this page (role, name, keyboard, focus, and announced states), on the Accessibility story\n- in CI on Linux, each story's screenshot against its reference image\n\nLatest results: [CI on main](https://github.com/ben-averill/datum/actions/workflows/ci.yml?query=branch%3Amain).\n\n## Decisions\n\n- [ADR 046: One renderer and a recipe per role replace component templates, as an experiment](https://github.com/ben-averill/datum/blob/main/docs/decisions/046-one-renderer-and-a-recipe-per-role-in-place-of-component-templates.md) (Accepted)\n- [ADR 040: Agent skills are hand-written, with generated references, and every name they use is checked](https://github.com/ben-averill/datum/blob/main/docs/decisions/040-agent-skills-are-hand-written-with-generated-references-and-every-name-checked.md) (Accepted)\n- [ADR 029: A prop can be required with a boolean prop](https://github.com/ben-averill/datum/blob/main/docs/decisions/029-a-prop-can-be-required-with-a-boolean-prop.md) (Accepted)\n- [ADR 027: Two read-only subagents review what validation cannot judge](https://github.com/ben-averill/datum/blob/main/docs/decisions/027-two-read-only-subagents-review-what-validation-cannot-judge.md) (Accepted)\n- [ADR 019: Components follow the reading direction: logical CSS, checked when generated, with keyboard direction from React Aria's locale](https://github.com/ben-averill/datum/blob/main/docs/decisions/019-components-follow-the-reading-direction.md) (Accepted)\n- [ADR 014: Only props cross a component boundary, and foreground is the one value that carries into a child](https://github.com/ben-averill/datum/blob/main/docs/decisions/014-only-props-cross-a-component-boundary.md) (Accepted)\n- [ADR 005: A shared control tier of grouped plain tokens, admitted only when two components use it](https://github.com/ben-averill/datum/blob/main/docs/decisions/005-shared-control-tier.md) (Accepted)\n\n## Source\n\n- [Spec](https://github.com/ben-averill/datum/blob/main/specs/button/button.spec.yaml): `specs/button/button.spec.yaml`\n- [React component](https://github.com/ben-averill/datum/blob/main/packages/react/src/button/): `packages/react/src/button/`\n- [Resolved table](https://github.com/ben-averill/datum/blob/main/packages/specs/button.json): `packages/specs/button.json`\n- [Stories](https://github.com/ben-averill/datum/blob/main/stories/button.stories.tsx): `stories/button.stories.tsx`\n"})))()}var F;function I(){return(I=e((()=>{F=`<!-- Generated by ds generate from specs/icon/icon.spec.yaml (generators/docs/). Do not edit: change the spec or the generator, then run npm run generate. -->

# Icon

A symbol from the icon set, sized to sit beside text at the same size. It follows the text color around it unless a tone is set.

Status: draft. Category: Media.

\`\`\`tsx
import { Icon } from '@datum/react';

<Icon name="settings" />
\`\`\`

## Usage

Do:

- Give an icon that stands alone, with no text beside it, a label saying what it means.
- Set the size to the size of the text it sits beside.

Don't:

- Label an icon that repeats the text next to it; leave it decorative.
- Rely on an icon's color alone to carry meaning.

## Anatomy

| Part | What it is | Component | Shown when |
| --- | --- | --- | --- |
| \`glyph\` | The symbol, drawn as strokes in the foreground color. A glyph that points along the reading direction mirrors in right-to-left layouts; its entry in icons/icons.yaml says whether it does, so no prop sets it. |  | always |

## Props

| Prop | Type | Default | Required | Description |
| --- | --- | --- | --- | --- |
| \`name\` | \`IconName\` |  | yes | Which glyph to draw, by its name in icons/icons.yaml. |
| \`label\` | \`string\` |  |  | What the icon means, for an icon that stands alone. Without it the icon is decorative and hidden from assistive technology. |
| \`size\` | \`'sm' \\| 'md' \\| 'lg'\` | \`md\` |  | Matches the line height of text at the same size, so an icon beside a label lines up with it. |
| \`tone\` | \`'inherit' \\| 'default' \\| 'muted'\` | \`inherit\` |  | The color. inherit takes the foreground of the part the icon sits in, as inside a button; default and muted are for an icon on a surface of its own. |

## States

Rest only.

## Tokens

Each layer sets bindings over the ones before it.

| Layer | Part | Property | Token |
| --- | --- | --- | --- |
| Base | \`glyph\` | size | \`icon.size.{size}\` |
| Base | \`glyph\` | stroke-width | \`icon.stroke-width\` |
| tone: default | \`glyph\` | foreground | \`color.icon.default\` |
| tone: muted | \`glyph\` | foreground | \`color.icon.muted\` |

Values at the defaults (brand a, theme light, density comfortable). Every row and permutation is in the JSON beside this file.

| Token | Tier | Value | Changes with |
| --- | --- | --- | --- |
| \`color.icon.default\` | semantic | oklch(0.4400 0.0110 260.00) (#4f5359) | theme |
| \`color.icon.muted\` | semantic | oklch(0.6100 0.0120 260.00) (#7f838b) | theme |
| \`icon.size.lg\` | semantic | 28px | density |
| \`icon.size.md\` | semantic | 24px | density |
| \`icon.size.sm\` | semantic | 20px | density |
| \`icon.stroke-width\` | semantic | 2px |  |

## Accessibility

- Pattern: none. Role: \`img\`. Accessible name: the \`label\` prop.
- Contrast: non-text 3:1, checked for every row in every permutation by ds validate.

Tested by npm run test-storybook in each of: brand a, light theme; brand a, dark theme; brand b, light theme; brand b, dark theme; right to left, at the defaults; compact density, at the defaults. In each mode it checks:

- axe-core, with the WCAG 2.0 to 2.2 A and AA rules, on every story
- the contract on this page (role, name, keyboard, focus, and announced states), on the Accessibility story
- in CI on Linux, each story's screenshot against its reference image

Latest results: [CI on main](https://github.com/ben-averill/datum/actions/workflows/ci.yml?query=branch%3Amain).

## Decisions

- [ADR 046: One renderer and a recipe per role replace component templates, as an experiment](https://github.com/ben-averill/datum/blob/main/docs/decisions/046-one-renderer-and-a-recipe-per-role-in-place-of-component-templates.md) (Accepted)
- [ADR 040: Agent skills are hand-written, with generated references, and every name they use is checked](https://github.com/ben-averill/datum/blob/main/docs/decisions/040-agent-skills-are-hand-written-with-generated-references-and-every-name-checked.md) (Accepted)
- [ADR 019: Components follow the reading direction: logical CSS, checked when generated, with keyboard direction from React Aria's locale](https://github.com/ben-averill/datum/blob/main/docs/decisions/019-components-follow-the-reading-direction.md) (Accepted)
- [ADR 014: Only props cross a component boundary, and foreground is the one value that carries into a child](https://github.com/ben-averill/datum/blob/main/docs/decisions/014-only-props-cross-a-component-boundary.md) (Accepted)
- [ADR 011: Icon strokes keep one width at every size, set by the icon.stroke-width token](https://github.com/ben-averill/datum/blob/main/docs/decisions/011-icon-strokes-keep-one-width.md) (Accepted)
- [ADR 010: A glyph name is a prop of its own type, icon, checked against the icon set](https://github.com/ben-averill/datum/blob/main/docs/decisions/010-glyph-names-are-an-icon-prop-type.md) (Accepted)
- [ADR 009: The icon set is a foundation, and the Icon component lives in Components > Media](https://github.com/ben-averill/datum/blob/main/docs/decisions/009-icon-set-in-foundations.md) (Accepted)

## Source

- [Spec](https://github.com/ben-averill/datum/blob/main/specs/icon/icon.spec.yaml): \`specs/icon/icon.spec.yaml\`
- [React component](https://github.com/ben-averill/datum/blob/main/packages/react/src/icon/): \`packages/react/src/icon/\`
- [Resolved table](https://github.com/ben-averill/datum/blob/main/packages/specs/icon.json): \`packages/specs/icon.json\`
- [Stories](https://github.com/ben-averill/datum/blob/main/stories/icon.stories.tsx): \`stories/icon.stories.tsx\`
`})))()}var L;function R(){return(R=e((()=>{L=`{
  "version": 1,
  "release": "0.1.0",
  "name": "Datum",
  "description": "A small, unbranded design system. YAML specs and DTCG tokens are the only sources; React, Storybook, Figma, and docs are generated from them by the ds CLI. Color and type values are placeholders.",
  "links": {
    "llms": "llms.txt",
    "design": "DESIGN.md",
    "tokens": "packages/tokens/explorer.json",
    "icons": "packages/icons/icons.json",
    "playbooks": "packages/docs/playbooks.md",
    "migration": "packages/docs/migration.md",
    "agents": "AGENTS.md",
    "decisions": "docs/decisions/",
    "site": "https://ben-averill.github.io/datum/"
  },
  "axes": [
    {
      "name": "brand",
      "contexts": [
        "a",
        "b"
      ],
      "default": "a"
    },
    {
      "name": "theme",
      "contexts": [
        "light",
        "dark"
      ],
      "default": "light"
    },
    {
      "name": "density",
      "contexts": [
        "comfortable",
        "compact"
      ],
      "default": "comfortable"
    }
  ],
  "components": [
    {
      "name": "button",
      "title": "Button",
      "description": "Starts an action, such as saving a form or opening a dialog.",
      "status": "draft",
      "category": "actions",
      "component": "Button",
      "import": "import { Button } from '@datum/react';",
      "example": "<Button label=\\"Save\\" />",
      "props": [
        {
          "name": "emphasis",
          "type": "'primary' | 'secondary'",
          "default": "primary",
          "required": false,
          "description": "How much attention the button draws. Use one primary button per view; secondary for the actions beside it."
        },
        {
          "name": "size",
          "type": "'sm' | 'md' | 'lg'",
          "default": "md",
          "required": false,
          "description": "How large the button is, from its minimum height and padding to its text and icons. Match the size of the controls around it."
        },
        {
          "name": "label",
          "type": "string",
          "required": true,
          "description": "The text naming the action, a verb such as Save. It is also the accessible name."
        },
        {
          "name": "iconLeading",
          "type": "IconName",
          "required": false,
          "description": "A glyph to show before the label, reinforcing what the action does."
        },
        {
          "name": "iconTrailing",
          "type": "IconName",
          "required": false,
          "description": "A glyph to show after the label, such as a chevron for an action that opens something."
        },
        {
          "name": "disabled",
          "type": "boolean",
          "default": "false",
          "required": false,
          "state": "disabled",
          "description": "Prevents the action and shows the disabled state. A disabled button leaves the tab order, as a native disabled button does; say nearby what would enable it."
        },
        {
          "name": "loading",
          "type": "boolean",
          "default": "false",
          "required": false,
          "state": "loading",
          "description": "Shows that the action is in progress, with a spinner over the hidden content. The button keeps its width and focus, and ignores presses meanwhile; a loading submit button does not submit its form again, by press or by Enter in a field."
        },
        {
          "name": "loadingLabel",
          "type": "string",
          "required": false,
          "requiredWith": "loading",
          "description": "What is happening while loading, such as Saving, in the same language as the label. Required whenever loading may be true. It becomes the button's accessible name while loading, so a screen reader announces it when loading starts and the label when it ends, while the button has focus. When loading starts elsewhere, such as Enter in a form field, the app announces progress or the result in a live region."
        },
        {
          "name": "type",
          "type": "'button' | 'submit'",
          "default": "button",
          "required": false,
          "description": "What pressing it does inside a form. button runs only its own action; submit submits the form it is in, as Enter in a field also does."
        }
      ],
      "parts": [
        {
          "name": "container",
          "description": "The pressable surface that holds the other parts. The icons and label sit in a row in reading order; the spinner sits over them."
        },
        {
          "name": "icon-leading",
          "description": "An optional icon before the label.",
          "component": "Icon",
          "when": "iconLeading"
        },
        {
          "name": "label",
          "description": "The visible text naming the action. It stays on one line while there is room, and wraps when the text is enlarged or space runs out, so the button grows taller rather than clipping it."
        },
        {
          "name": "icon-trailing",
          "description": "An optional icon after the label.",
          "component": "Icon",
          "when": "iconTrailing"
        },
        {
          "name": "spinner",
          "description": "Shows that the action is in progress, centered over the icons and label, which stay in place but hidden so the button keeps its width. With a loading label, the spinner is named by it and the hidden content leaves the accessible name, so the button is announced by what is happening (Saving). If a platform cannot require the loading label and it is missing, the spinner is decorative and the name stays the label. Animated by each platform; it reduces to a still glyph when the reader asks for reduced motion.",
          "component": "Icon",
          "when": "loading"
        }
      ],
      "states": [
        "hover",
        "pressed",
        "focus-visible",
        "loading",
        "disabled"
      ],
      "events": [
        {
          "name": "onPress",
          "description": "The user activated the button, by pointer, touch, Enter, or Space.",
          "blockedBy": [
            "disabled",
            "loading"
          ]
        }
      ],
      "accessibility": {
        "pattern": "button",
        "role": "button",
        "name": "label",
        "keyboard": [
          {
            "keys": [
              "Enter",
              "Space"
            ],
            "fires": "onPress"
          }
        ],
        "focus": {
          "tabStop": true,
          "disabled": "skipped"
        },
        "announced": [
          {
            "state": "disabled",
            "attribute": "aria-disabled"
          },
          {
            "state": "loading",
            "attribute": "aria-disabled"
          }
        ]
      },
      "usage": {
        "do": [
          "Name the action with a verb, such as Save or Delete, in a word or two.",
          "Use one primary button per view, for the action most people take next; make the others secondary.",
          "Show loading while the action runs, rather than disabling the button.",
          "Write the loading label as the action in progress, such as Saving or Sending.",
          "When a form submits from a field, announce its progress or result in a live region; the button is announced only while it has focus.",
          "Use submit for the button that sends a form, so Enter in a field sends it too."
        ],
        "dont": [
          "Use a button to go to another page; use a link.",
          "Disable a button without saying nearby what would enable it.",
          "Put an icon on every button in a group; save icons for the ones they make easier to tell apart."
        ]
      },
      "bindings": [
        {
          "target": "container.background",
          "layers": [
            {
              "from": "base",
              "token": "color.action.{emphasis}.background"
            },
            {
              "from": "states.hover",
              "token": "color.action.{emphasis}.background-hover"
            },
            {
              "from": "states.pressed",
              "token": "color.action.{emphasis}.background-active"
            },
            {
              "from": "states.disabled",
              "token": "color.action.disabled.background"
            }
          ]
        },
        {
          "target": "container.foreground",
          "layers": [
            {
              "from": "base",
              "token": "color.action.{emphasis}.foreground"
            },
            {
              "from": "states.disabled",
              "token": "color.action.disabled.foreground"
            }
          ]
        },
        {
          "target": "container.min-height",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.height"
            }
          ]
        },
        {
          "target": "container.padding-inline",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.padding-inline"
            }
          ]
        },
        {
          "target": "container.padding-block",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.padding-block"
            }
          ]
        },
        {
          "target": "container.gap",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.gap"
            }
          ]
        },
        {
          "target": "container.radius",
          "layers": [
            {
              "from": "base",
              "token": "control.{size}.radius"
            }
          ]
        },
        {
          "target": "label.typography",
          "layers": [
            {
              "from": "base",
              "token": "typography.label.{size}"
            }
          ]
        },
        {
          "target": "container.border-color",
          "layers": [
            {
              "from": "variants.emphasis.secondary",
              "token": "color.action.secondary.border"
            },
            {
              "from": "states.disabled",
              "token": "color.action.disabled.border"
            }
          ]
        },
        {
          "target": "container.border-width",
          "layers": [
            {
              "from": "variants.emphasis.secondary",
              "token": "border.width.default"
            }
          ]
        },
        {
          "target": "container.focus-ring-color",
          "layers": [
            {
              "from": "states.focus-visible",
              "token": "color.focus.ring"
            }
          ]
        },
        {
          "target": "container.focus-ring-width",
          "layers": [
            {
              "from": "states.focus-visible",
              "token": "focus.ring.width"
            }
          ]
        },
        {
          "target": "container.focus-ring-offset",
          "layers": [
            {
              "from": "states.focus-visible",
              "token": "focus.ring.offset"
            }
          ]
        }
      ],
      "tokens": [
        "border.width.default",
        "color.action.disabled.background",
        "color.action.disabled.border",
        "color.action.disabled.foreground",
        "color.action.primary.background",
        "color.action.primary.background-active",
        "color.action.primary.background-hover",
        "color.action.primary.foreground",
        "color.action.secondary.background",
        "color.action.secondary.background-active",
        "color.action.secondary.background-hover",
        "color.action.secondary.border",
        "color.action.secondary.foreground",
        "color.focus.ring",
        "control.lg.gap",
        "control.lg.height",
        "control.lg.padding-block",
        "control.lg.padding-inline",
        "control.lg.radius",
        "control.md.gap",
        "control.md.height",
        "control.md.padding-block",
        "control.md.padding-inline",
        "control.md.radius",
        "control.sm.gap",
        "control.sm.height",
        "control.sm.padding-block",
        "control.sm.padding-inline",
        "control.sm.radius",
        "focus.ring.offset",
        "focus.ring.width",
        "typography.label.lg",
        "typography.label.md",
        "typography.label.sm"
      ],
      "links": {
        "docs": "packages/docs/button.md",
        "data": "packages/docs/button.json",
        "table": "packages/specs/button.json",
        "storybook": "Components/Actions/Button"
      }
    },
    {
      "name": "icon",
      "title": "Icon",
      "description": "A symbol from the icon set, sized to sit beside text at the same size. It follows the text color around it unless a tone is set.",
      "status": "draft",
      "category": "media",
      "component": "Icon",
      "import": "import { Icon } from '@datum/react';",
      "example": "<Icon name=\\"settings\\" />",
      "props": [
        {
          "name": "name",
          "type": "IconName",
          "required": true,
          "description": "Which glyph to draw, by its name in icons/icons.yaml."
        },
        {
          "name": "label",
          "type": "string",
          "required": false,
          "description": "What the icon means, for an icon that stands alone. Without it the icon is decorative and hidden from assistive technology."
        },
        {
          "name": "size",
          "type": "'sm' | 'md' | 'lg'",
          "default": "md",
          "required": false,
          "description": "Matches the line height of text at the same size, so an icon beside a label lines up with it."
        },
        {
          "name": "tone",
          "type": "'inherit' | 'default' | 'muted'",
          "default": "inherit",
          "required": false,
          "description": "The color. inherit takes the foreground of the part the icon sits in, as inside a button; default and muted are for an icon on a surface of its own."
        }
      ],
      "parts": [
        {
          "name": "glyph",
          "description": "The symbol, drawn as strokes in the foreground color. A glyph that points along the reading direction mirrors in right-to-left layouts; its entry in icons/icons.yaml says whether it does, so no prop sets it."
        }
      ],
      "states": [],
      "events": [],
      "accessibility": {
        "pattern": "none",
        "role": "img",
        "name": "label",
        "keyboard": [],
        "announced": []
      },
      "usage": {
        "do": [
          "Give an icon that stands alone, with no text beside it, a label saying what it means.",
          "Set the size to the size of the text it sits beside."
        ],
        "dont": [
          "Label an icon that repeats the text next to it; leave it decorative.",
          "Rely on an icon's color alone to carry meaning."
        ]
      },
      "bindings": [
        {
          "target": "glyph.size",
          "layers": [
            {
              "from": "base",
              "token": "icon.size.{size}"
            }
          ]
        },
        {
          "target": "glyph.stroke-width",
          "layers": [
            {
              "from": "base",
              "token": "icon.stroke-width"
            }
          ]
        },
        {
          "target": "glyph.foreground",
          "layers": [
            {
              "from": "variants.tone.default",
              "token": "color.icon.default"
            },
            {
              "from": "variants.tone.muted",
              "token": "color.icon.muted"
            }
          ]
        }
      ],
      "tokens": [
        "color.icon.default",
        "color.icon.muted",
        "icon.size.lg",
        "icon.size.md",
        "icon.size.sm",
        "icon.stroke-width"
      ],
      "links": {
        "docs": "packages/docs/icon.md",
        "data": "packages/docs/icon.json",
        "table": "packages/specs/icon.json",
        "storybook": "Components/Media/Icon"
      }
    }
  ],
  "tokens": [
    {
      "path": "border.width.default",
      "cssVar": "--border-width-default",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "border.width.strong",
      "cssVar": "--border-width-strong",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.sm",
      "cssVar": "--radius-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.md",
      "cssVar": "--radius-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.lg",
      "cssVar": "--radius-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "radius.full",
      "cssVar": "--radius-full",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "focus.ring.width",
      "cssVar": "--focus-ring-width",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "focus.ring.offset",
      "cssVar": "--focus-ring-offset",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "icon.size.sm",
      "cssVar": "--icon-size-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "icon.size.md",
      "cssVar": "--icon-size-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "icon.size.lg",
      "cssVar": "--icon-size-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "icon.stroke-width",
      "cssVar": "--icon-stroke-width",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "typography.body.sm",
      "cssVar": "--typography-body-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.body.md",
      "cssVar": "--typography-body-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.body.lg",
      "cssVar": "--typography-body-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.label.sm",
      "cssVar": "--typography-label-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "typography.label.md",
      "cssVar": "--typography-label-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "typography.label.lg",
      "cssVar": "--typography-label-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "typography.heading.sm",
      "cssVar": "--typography-heading-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "brand"
      ],
      "boundBy": []
    },
    {
      "path": "typography.heading.md",
      "cssVar": "--typography-heading-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "brand"
      ],
      "boundBy": []
    },
    {
      "path": "typography.heading.lg",
      "cssVar": "--typography-heading-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "brand"
      ],
      "boundBy": []
    },
    {
      "path": "typography.code.sm",
      "cssVar": "--typography-code-sm",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.code.md",
      "cssVar": "--typography-code-md",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "typography.code.lg",
      "cssVar": "--typography-code-lg",
      "type": "typography",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "container.sm",
      "cssVar": "--container-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "container.md",
      "cssVar": "--container-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "container.lg",
      "cssVar": "--container-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [],
      "boundBy": []
    },
    {
      "path": "color.surface.default",
      "cssVar": "--color-surface-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.surface.raised",
      "cssVar": "--color-surface-raised",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.surface.sunken",
      "cssVar": "--color-surface-sunken",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.surface.inverse",
      "cssVar": "--color-surface-inverse",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.text.default",
      "cssVar": "--color-text-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        },
        {
          "against": "color.surface.sunken",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.muted",
      "cssVar": "--color-text-muted",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.inverse",
      "cssVar": "--color-text-inverse",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.inverse",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.link",
      "cssVar": "--color-text-link",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.disabled",
      "cssVar": "--color-text-disabled",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.text.success",
      "cssVar": "--color-text-success",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.danger",
      "cssVar": "--color-text-danger",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.text.warning",
      "cssVar": "--color-text-warning",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 4.5
        },
        {
          "against": "color.surface.raised",
          "min": 4.5
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.icon.default",
      "cssVar": "--color-icon-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        },
        {
          "against": "color.surface.raised",
          "min": 3
        }
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "color.icon.muted",
      "cssVar": "--color-icon-muted",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        }
      ],
      "boundBy": [
        "icon"
      ]
    },
    {
      "path": "color.border.default",
      "cssVar": "--color-border-default",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": []
    },
    {
      "path": "color.border.strong",
      "cssVar": "--color-border-strong",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        }
      ],
      "boundBy": []
    },
    {
      "path": "color.action.primary.background",
      "cssVar": "--color-action-primary-background",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.primary.background-hover",
      "cssVar": "--color-action-primary-background-hover",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.primary.background-active",
      "cssVar": "--color-action-primary-background-active",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.primary.foreground",
      "cssVar": "--color-action-primary-foreground",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "contrast": [
        {
          "against": "color.action.primary.background",
          "min": 4.5
        },
        {
          "against": "color.action.primary.background-hover",
          "min": 4.5
        },
        {
          "against": "color.action.primary.background-active",
          "min": 4.5
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.background",
      "cssVar": "--color-action-secondary-background",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.background-hover",
      "cssVar": "--color-action-secondary-background-hover",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.background-active",
      "cssVar": "--color-action-secondary-background-active",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.border",
      "cssVar": "--color-action-secondary-border",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.secondary.foreground",
      "cssVar": "--color-action-secondary-foreground",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.action.secondary.background",
          "min": 4.5
        },
        {
          "against": "color.action.secondary.background-hover",
          "min": 4.5
        },
        {
          "against": "color.action.secondary.background-active",
          "min": 4.5
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.disabled.background",
      "cssVar": "--color-action-disabled-background",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.disabled.foreground",
      "cssVar": "--color-action-disabled-foreground",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.action.disabled.border",
      "cssVar": "--color-action-disabled-border",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "theme"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "color.focus.ring",
      "cssVar": "--color-focus-ring",
      "type": "color",
      "tier": "semantic",
      "dependsOn": [
        "brand",
        "theme"
      ],
      "contrast": [
        {
          "against": "color.surface.default",
          "min": 3
        },
        {
          "against": "color.surface.raised",
          "min": 3
        }
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "space.2xs",
      "cssVar": "--space-2xs",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.xs",
      "cssVar": "--space-xs",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.sm",
      "cssVar": "--space-sm",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.md",
      "cssVar": "--space-md",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.lg",
      "cssVar": "--space-lg",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.xl",
      "cssVar": "--space-xl",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "space.2xl",
      "cssVar": "--space-2xl",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.sm.font-size",
      "cssVar": "--type-sm-font-size",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.sm.line-height",
      "cssVar": "--type-sm-line-height",
      "type": "number",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.sm.leading",
      "cssVar": "--type-sm-leading",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.md.font-size",
      "cssVar": "--type-md-font-size",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.md.line-height",
      "cssVar": "--type-md-line-height",
      "type": "number",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.md.leading",
      "cssVar": "--type-md-leading",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.lg.font-size",
      "cssVar": "--type-lg-font-size",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.lg.line-height",
      "cssVar": "--type-lg-line-height",
      "type": "number",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "type.lg.leading",
      "cssVar": "--type-lg-leading",
      "type": "dimension",
      "tier": "semantic",
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.sm.height",
      "cssVar": "--control-sm-height",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.padding-inline",
      "cssVar": "--control-sm-padding-inline",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.padding-block",
      "cssVar": "--control-sm-padding-block",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.gap",
      "cssVar": "--control-sm-gap",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.sm.font-size",
      "cssVar": "--control-sm-font-size",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.sm.radius",
      "cssVar": "--control-sm-radius",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "brand"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.height",
      "cssVar": "--control-md-height",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.padding-inline",
      "cssVar": "--control-md-padding-inline",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.padding-block",
      "cssVar": "--control-md-padding-block",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.gap",
      "cssVar": "--control-md-gap",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.md.font-size",
      "cssVar": "--control-md-font-size",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.md.radius",
      "cssVar": "--control-md-radius",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "brand"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.height",
      "cssVar": "--control-lg-height",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.padding-inline",
      "cssVar": "--control-lg-padding-inline",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.padding-block",
      "cssVar": "--control-lg-padding-block",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.gap",
      "cssVar": "--control-lg-gap",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [],
      "boundBy": [
        "button"
      ]
    },
    {
      "path": "control.lg.font-size",
      "cssVar": "--control-lg-font-size",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "density"
      ],
      "boundBy": []
    },
    {
      "path": "control.lg.radius",
      "cssVar": "--control-lg-radius",
      "type": "dimension",
      "tier": "shared",
      "provisional": true,
      "dependsOn": [
        "brand"
      ],
      "boundBy": [
        "button"
      ]
    }
  ],
  "icons": [
    {
      "name": "arrow-left",
      "mirror": true
    },
    {
      "name": "arrow-right",
      "mirror": true
    },
    {
      "name": "check",
      "mirror": false
    },
    {
      "name": "chevron-down",
      "mirror": false
    },
    {
      "name": "chevron-left",
      "mirror": true
    },
    {
      "name": "chevron-right",
      "mirror": true
    },
    {
      "name": "chevron-up",
      "mirror": false
    },
    {
      "name": "circle-check",
      "mirror": false
    },
    {
      "name": "circle-exclamation-point",
      "mirror": false
    },
    {
      "name": "copy",
      "mirror": false
    },
    {
      "name": "external-link",
      "mirror": false
    },
    {
      "name": "eye",
      "mirror": false
    },
    {
      "name": "eye-off",
      "mirror": false
    },
    {
      "name": "house",
      "mirror": false
    },
    {
      "name": "info",
      "mirror": false
    },
    {
      "name": "loader-circle",
      "mirror": false
    },
    {
      "name": "log-out",
      "mirror": true
    },
    {
      "name": "menu",
      "mirror": false
    },
    {
      "name": "minus",
      "mirror": false
    },
    {
      "name": "plus",
      "mirror": false
    },
    {
      "name": "redo-2",
      "mirror": true
    },
    {
      "name": "search",
      "mirror": false
    },
    {
      "name": "settings",
      "mirror": false
    },
    {
      "name": "trash",
      "mirror": false
    },
    {
      "name": "triangle-exclamation-point",
      "mirror": false
    },
    {
      "name": "undo-2",
      "mirror": true
    },
    {
      "name": "user",
      "mirror": false
    },
    {
      "name": "x",
      "mirror": false
    }
  ],
  "playbooks": [
    {
      "id": "edit-token",
      "title": "Edit a token value",
      "bump": "Patch or minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#edit-token"
    },
    {
      "id": "add-token",
      "title": "Add a token",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#add-token"
    },
    {
      "id": "add-component",
      "title": "Add a component",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#add-component"
    },
    {
      "id": "add-variant",
      "title": "Add a variant or state",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#add-variant"
    },
    {
      "id": "deprecate",
      "title": "Deprecate a token, component, prop, value, or icon",
      "bump": "Minor",
      "needs": [],
      "link": "packages/docs/playbooks.md#deprecate"
    },
    {
      "id": "rename",
      "title": "Rename",
      "bump": "Minor, then major on removal",
      "needs": [],
      "link": "packages/docs/playbooks.md#rename"
    },
    {
      "id": "remove",
      "title": "Remove",
      "bump": "Major",
      "needs": [],
      "link": "packages/docs/playbooks.md#remove"
    },
    {
      "id": "change-pipeline",
      "title": "Change the pipeline itself",
      "bump": "Depends on output impact",
      "needs": [],
      "link": "packages/docs/playbooks.md#change-pipeline"
    }
  ],
  "skills": [
    {
      "name": "datum-buttons",
      "description": "Choose and write Datum buttons, deciding button or link, primary or secondary emphasis, size, icons, loading or disabled, and submit. Use when adding, reviewing, or changing an action in a UI built with Datum.",
      "link": "skills/datum-buttons/SKILL.md"
    },
    {
      "name": "datum-review",
      "description": "Review UI code built with the Datum design system against each component's usage guidance, its accessibility contract, and DESIGN.md's rules, reporting each finding as must, should, or consider with a fix. Use when asked to review, audit, or check a screen, component, or pull request that uses Datum.",
      "link": "skills/datum-review/SKILL.md"
    },
    {
      "name": "datum-setup",
      "description": "Set up the Datum design system in a React project, with its tokens and component styles, its brand, theme, and density, and its design context. Use when adding Datum to a project, when Datum components render unstyled, or when switching a brand, theme, or density.",
      "link": "skills/datum-setup/SKILL.md"
    }
  ]
}
`})))()}function z(){return(0,V.jsx)(`ul`,{className:`ds-mf-summary`,children:W.map(e=>(0,V.jsxs)(`li`,{children:[(0,V.jsx)(`a`,{href:`#${e.name}`,children:(0,V.jsx)(`code`,{children:e.name})}),`: `,e.description]},e.name))})}function B(){return W.length?(0,V.jsx)(`div`,{className:`ds-status ds-an`,children:W.map(e=>(0,V.jsxs)(`section`,{id:e.name,"aria-labelledby":`${e.name}-title`,children:[(0,V.jsx)(`h2`,{id:`${e.name}-title`,children:(0,V.jsx)(`code`,{children:e.name})}),(0,V.jsx)(`p`,{children:e.description}),(0,V.jsxs)(`p`,{className:`ds-muted`,children:[(0,V.jsxs)(`code`,{children:[`skills/`,e.name,`/SKILL.md`]}),`, `,J(new Blob([e.body]).size),`. References (`,J(e.refs.reduce((e,t)=>e+t.size,0)),`): `,e.refs.map((e,t)=>(0,V.jsxs)(`span`,{children:[t?`, `:``,(0,V.jsx)(`code`,{children:e.file})]},e.file))]}),(0,V.jsxs)(`details`,{className:`ds-details ds-mf-raw`,children:[(0,V.jsxs)(`summary`,{children:[(0,V.jsx)(`span`,{children:`Instructions`}),(0,V.jsx)(`span`,{className:`ds-muted`,children:`SKILL.md`})]}),(0,V.jsx)(`div`,{className:`ds-dm-body`,children:(0,V.jsx)(i,{options:{overrides:{a:{component:K},pre:{component:q},h1:{component:`h3`},h2:{component:`h4`},h3:{component:`h5`}}},children:e.body})})]})]},e.name))}):(0,V.jsx)(`p`,{className:`ds-muted`,children:`No skills yet: add skills/<name>/SKILL.md.`})}var V,H,U,W,G,K,q,J;function Y(){return(Y=e((()=>{c(),u(),f(),m(),g(),v(),b(),S(),w(),E(),O(),A(),M(),P(),I(),R(),o(),V=t(),H=Object.assign({"../../skills/datum-buttons/SKILL.md":s,"../../skills/datum-review/SKILL.md":l,"../../skills/datum-setup/SKILL.md":d}),U=Object.assign({"../../skills/datum-buttons/references/GENERATED.md":p,"../../skills/datum-buttons/references/button.md":h,"../../skills/datum-buttons/references/manifest.json":_,"../../skills/datum-review/references/DESIGN.md":y,"../../skills/datum-review/references/GENERATED.md":x,"../../skills/datum-review/references/button.md":C,"../../skills/datum-review/references/icon.md":T,"../../skills/datum-review/references/manifest.json":D,"../../skills/datum-setup/references/DESIGN.md":k,"../../skills/datum-setup/references/GENERATED.md":j,"../../skills/datum-setup/references/button.md":N,"../../skills/datum-setup/references/icon.md":F,"../../skills/datum-setup/references/manifest.json":L}),W=Object.keys(H).sort().map(e=>{let t=e.split(`/`).at(-2),n=/^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(H[e].replace(/\r\n/g,`
`)),r=/^description: (.*)$/m.exec(n?.[1]??``)?.[1]??``,i=Object.keys(U).filter(e=>e.includes(`/skills/${t}/references/`)&&!e.endsWith(`GENERATED.md`)).map(e=>({file:e.split(`/`).at(-1),size:new Blob([U[e]]).size}));return{name:t,description:r,body:n?.[2]??H[e],refs:i}}),G=e=>Array.isArray(e)?e.map(G).join(``):typeof e==`string`?e:``,K=({href:e,children:t})=>G(t)===e?(0,V.jsx)(`code`,{children:e}):(0,V.jsxs)(`span`,{children:[t,` `,(0,V.jsx)(`code`,{className:`ds-muted`,children:e})]}),q=({children:e})=>(0,V.jsx)(`pre`,{tabIndex:0,children:e}),J=e=>`${(e/1024).toFixed(1)} KB`})))()}function X(e){let t={code:`code`,h1:`h1`,p:`p`,pre:`pre`,...r(),...e.components};return(0,Q.jsxs)(Q.Fragment,{children:[(0,Q.jsx)(a,{title:`Agents/Skills`}),`
`,(0,Q.jsx)(t.h1,{id:`skills`,children:`Skills`}),`
`,(0,Q.jsxs)(t.p,{children:[`Agent Skills for people building with Datum, in the open Agent Skills format, so any agent that reads skills can use them. Each is a `,(0,Q.jsx)(t.code,{children:`SKILL.md`}),` written by hand in `,(0,Q.jsx)(t.code,{children:`skills/`}),`: the procedure and the judgment, which look facts up rather than restate them. `,(0,Q.jsx)(t.code,{children:`ds generate`}),` copies the generated files a skill links (component pages, DESIGN.md, the manifest) into its `,(0,Q.jsx)(t.code,{children:`references/`}),`, and `,(0,Q.jsx)(t.code,{children:`ds validate`}),` fails when a skill names a component, prop, value, glyph, token, or link the system does not have (ADR 040). Install them in a project with:`]}),`
`,(0,Q.jsx)(t.pre,{children:(0,Q.jsx)(t.code,{className:`language-sh`,children:`npx skills add ben-averill/datum
`})}),`
`,(0,Q.jsx)(z,{}),`
`,(0,Q.jsx)(B,{})]})}function Z(e={}){let{wrapper:t}={...r(),...e.components};return t?(0,Q.jsx)(t,{...e,children:(0,Q.jsx)(X,{...e})}):X(e)}var Q;function $(){return($=e((()=>{Q=t(),n(),o(),Y()})))()}$();export{Z as default};