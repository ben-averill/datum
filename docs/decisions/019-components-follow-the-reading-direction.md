# ADR 019: Components follow the reading direction: logical CSS, checked when generated, with keyboard direction from React Aria's locale

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Proposed

## Context

The brief (Internationalization) says components use CSS logical properties, so right-to-left layouts work without extra code, and that icons which imply direction declare a mirror flag in `icons/icons.yaml`. Milestone 4's m4-rtl task makes that hold.

What was already true when the task started:

- **Spec bindings are named by design intent, and the generator maps them to logical CSS** (ADR 018): `height` becomes `block-size`, `min-width` becomes `min-inline-size`, `padding-inline` stays `padding-inline`. Button's parts are `icon-leading` and `icon-trailing`, not left and right.
- **The Icon mirrors** a glyph flagged `mirror: true` with `transform: scaleX(-1)` under `:dir(rtl)` (m4-icon), so it follows the nearest `dir` attribute.
- **Template structure is hand-written CSS** inside each template in `generators/react/`, and nothing stopped a template from writing `margin-left`.
- **The Storybook docs blocks** (`storybook/blocks/*.css`) used `margin-left`, `text-align: left`, and corner radii set by physical corner, so the token explorer's segmented control drew its rounded ends on the wrong sides in a right-to-left page.
- **React Aria takes direction from its locale, not from the page.** Its `useLocale` reads the `I18nProvider` locale, or the browser's language when there is none, and derives `rtl` or `ltr` from it. It never reads the `dir` attribute. Keyboard behavior that depends on direction (which arrow key moves forward in tabs, a slider, or a radio group) follows that locale.
- **The spec schema names keys physically** (`ArrowLeft`, `ArrowRight`), as the WAI-ARIA Authoring Practices do; the APG says horizontal arrow keys swap in right-to-left layouts.

## Decision

1. **Every declaration Datum writes names sides by the reading direction**: `inline-start` and `inline-end`, never left and right. Top and bottom stay, since only vertical writing modes change them and Datum does not support those.
2. **The generator enforces it.** `componentCss` fails `ds generate` when a component's stylesheet names a left or right side, naming the line, the declaration, and its logical replacement (`cli/src/lib/direction.ts`). The check covers properties with left or right in the name (`margin-left`, `border-top-right-radius`, `left`), the keywords `left` and `right` in `text-align`, `float`, and `clear`, and shorthands whose right and left values differ (`padding: 0 8px 0 4px`, `border-radius: 4px 0`). Transforms and background positions are not checked; the Icon's mirror is a transform on purpose.
3. **The same check runs over Storybook's own stylesheets** in a test, and those stylesheets now use logical properties.
4. **Layout direction comes from the page; keyboard direction comes from React Aria's locale.** The package documents (in `packages/react/GENERATED.md`) that an app sets `dir` and `lang` on `<html>` and wraps itself in React Aria's `I18nProvider` with the same locale, so the two agree. Datum adds no provider of its own.
5. **Specs keep the physical key names.** The schema's `keys` description says they are named as in a left-to-right layout and swap in a right-to-left one, as the APG describes and React Aria does.

## Alternatives considered

- **Rely on review to catch left and right.** Templates are few today, but every new component adds one, and a single `margin-left` breaks right-to-left with no failing check. A check costs one small module.
- **Lint with Stylelint's logical-property plugin.** It covers more cases, but it is a dependency beyond the core stack for a rule this repo can check in under a hundred lines, and it would not run inside `ds generate`, where the generated CSS is made.
- **Require `inline-size` and `block-size` instead of `width` and `height` too.** That matters only for vertical writing modes, which Datum does not support; the generator already emits the logical forms for its own bindings.
- **Ship a Datum provider that sets `dir` and React Aria's locale together.** It would keep them in step, but it is a new public component with no spec, and every app with a router or i18n library already owns its locale. Revisit if apps get it wrong.
- **Name keys logically in specs** (such as `ArrowStart`). No platform or the APG uses such names, so every generator would translate them back; describing the swap once in the schema is simpler.

## Consequences

- **Easier:**
  - Right-to-left layouts work without per-component code, and a template that breaks that fails generation with the fix.
  - The token explorer reads correctly in a right-to-left page.
- **Harder:**
  - Apps must keep `dir` and React Aria's locale in agreement; a page with `dir="rtl"` and an English browser gets right-to-left layout with left-to-right arrow keys.
- **Follow-up:**
  - m4-stories adds the Storybook direction toggle; it should set `dir` on the story root and React Aria's locale together.
  - The first component with direction-dependent keys (tabs, radio group, slider) gets a generated test that its arrow keys swap in a right-to-left locale.

## Links

- [The brief](../product-brief.md), Internationalization
- [ADR 017: React Aria Components](017-generated-react-builds-on-react-aria-components.md), [ADR 018: generated React](018-generated-react-is-typescript-source-from-a-template-per-component.md), [ADR 009: the icon set](009-icon-set-in-foundations.md), [ADR 010: glyph names](010-glyph-names-are-an-icon-prop-type.md)
- `cli/src/lib/direction.ts`, `generators/react/css.ts`, `cli/test/direction.test.ts`, `storybook/blocks/tokens.css`, `schema/spec.schema.json`
- [WAI-ARIA Authoring Practices: keyboard interface](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/)
