# ADR 021: Generated stories show every combination and state under a toolbar that sets the token axes, direction, and a pseudo-locale

- Date: 2026-12-11
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-11, by Ben Averill, in the milestone 4 review, with the industry practice noted below)

## Context

The brief fixes most of this task already:

- **Stories are generated** (ADR 002) into a committed top-level `stories/` folder with a `GENERATED.md` (ADR 003), by `ds generate` (brief, CLI), "covering every variant, size, and state" (brief, Code generation).
- **The toolbar** has brand, theme, density, direction, and pseudo-locale toggles (brief, milestone 4 and Internationalization). The axis toggles "only set data attributes, as the token explorer does" (ADR 004).
- **Direction** sets `dir` on the story root and React Aria's locale together, since React Aria reads direction from its locale and never from `dir` (ADR 019; ADR 017 follow-up).
- **Containers:** stories show container steps for a `fill` component (ADR 020).
- **Storybook docs pages** give every `div` an unlayered `font-size`, which beats the `datum.components` layer, so components render inside Storybook's `sb-unstyled` class (ADR 020).

Facts found while building:

- **Hover, pressed, and focus-visible cannot be set by props.** The generated CSS styles them on React Aria's data attributes (`data-hovered`, `data-pressed`, `data-focus-visible`; ADR 017), and React Aria writes those attributes after any props, so passing one in has no effect. Disabled and loading are props (`state: disabled` in the spec).
- **Storybook reads a component's props from its TypeScript types** to build Controls and the Docs props table. With TypeScript 7, which the repo uses, it reads none: Storybook asks for TypeScript 6 installed beside it.
- **A spec has no sample text.** A required string such as Button's `label` needs a value to render, and the pseudo-locale needs real-length text to be a useful test.
- **Translations run longer than English, and short text grows most.** W3C's "Text size in translation" gives IBM's average expansion by English length: 200 to 300% up to 10 characters, 180 to 200% for 11 to 20, 160 to 180% for 21 to 30, 140 to 160% for 31 to 50, and 130% over 70. Its 51 to 70 row (151 to 170%) is out of sequence with its neighbors.

## Decision

1. **One story file per component with a React template**, `stories/<name>.stories.tsx`, from `generators/stories/`. Its title is the navigation's `storyTitle` (`Components/<Category>/<Title>`), so the sidebar still follows the spec's `category`. It has:
   - **Default:** the spec's defaults and examples, with a control per prop.
   - **Combinations:** a table with a row for every combination of the props the token layers depend on (the resolved table's dimensions) and a column for rest and each state the spec lists.
   - **Containers**, for a component with container layers: a frame at each `container.<step>` width from the tokens, and one just below the first.
2. **A state with a prop is shown by its prop** (`loading: true`). **A state without one is forced** by keeping React Aria's data attribute on the rendered element, from the same map the CSS generator uses (`STATE_ATTRIBUTES`). A MutationObserver puts the attribute back when React Aria removes it on pointer leave. This needs no dependency and no story-only CSS in the generated components.
3. **Controls and the Docs props table come from the spec,** not from reading the component's types. The generator writes an `argTypes` entry per prop: the spec's description, an inline radio for an enum, a glyph picker for an icon prop (with none for an optional one), a text or boolean control otherwise, and the type and default for the table. Events are actions. This keeps the spec the source, and needs no TypeScript 6 install.
4. **Specs gain an optional `example`** on string and icon props: a sample value that reads like real use (`Save`). Stories use it; the component never sees it. Validation rejects it on other prop types, and an icon example must be a glyph in the set. Later docs (m5) and Figma (m6) can use it too.
5. **The toolbar** lives in `storybook/.storybook/preview.ts`. Brand, theme, and density list the axes in `packages/tokens/explorer.json`, so a new context appears with no edit there. One decorator (`withDatum` in `storybook/blocks/stories.tsx`) applies them to every story: the three data attributes, `dir` with React Aria's `I18nProvider` (`en-US` for left to right, `ar` for right to left) and a matching `lang`, all on an `sb-unstyled` frame painted with `color.surface.default`.
6. **The pseudo-locale** rewrites the string props a story lists (`parameters.datum.text`, from the spec's string props) before render: letters take accents, the text grows to the lower bound of IBM's expansion for its length (130% from 51 characters, skipping the out-of-sequence row), and brackets mark both ends. The added text has spaces, so it can wrap. It lives in `storybook/blocks/pseudo.ts`.
7. **`ds generate` writes `stories/` with `packages/react/`,** and `--check` covers both. `ds generate <component>` writes that component's folder and story. `npm run typecheck` now typechecks the Storybook workspace, which includes `stories/`.

## Alternatives considered

- **storybook-addon-pseudo-states** for hover and focus. It rewrites `:hover` and `:focus-visible` selectors, but the generated CSS uses React Aria's data attributes, so it would force nothing; it is also a dependency beyond the core stack.
- **Install TypeScript 6 beside 7** so Storybook can read props. It adds a dependency entry, and the props table would come from the generated types, one step removed from the spec. Writing `argTypes` from the spec is shorter and says exactly what the spec says.
- **A story per combination** (Primary Sm Hover, and so on). Button alone would have 36; the sidebar would be unreadable, and a reviewer compares states better side by side. One table per component is also one image for visual regression in m5.
- **Placeholder text from the prop name** (`Label`) instead of an `example` field. It renders, but the pseudo-locale then measures a word nobody would ship, and docs and Figma would need sample text later anyway.
- **Google's fixed expansion for pseudo-locales** (about a third longer). It underestimates short labels, which are most of a design system's text and grow the most in translation.

## Consequences

- Every component with a template gets stories with no story code to write; a new state or variant in a spec appears in Combinations on the next `ds generate`.
- Controls no longer depend on Storybook understanding TypeScript 7. If it later does, the spec-written `argTypes` still win.
- Forcing states by attribute depends on React Aria's attribute names, which `STATE_ATTRIBUTES` already pins for the CSS; a rename there updates both.
- Storybook shows the brand, theme, and density toolbar on every page, including the token explorer, which keeps its own axis switcher.
- Follow-up: m5 adds accessibility checks and visual regression on each Combinations table; the first `fill` component with a template gets a Containers story (the generator is tested with the sample Card); m6 can show a prop's `example` in Figma.

## Industry practice

Checked for the milestone 4 review (2026-12-11).

- **One table of every combination** is how React Spectrum 2 builds its visual-test stories (a generated power set of props), and Netlify uses one snapshot story per component because Chromatic bills per snapshot. Polaris and Primer mix an all-variants story with one story per variant. The cost: a change in any cell flags the whole table in visual regression.
- **Forcing states is a known choice with three common routes** (Chromatic: the pseudo-states addon, play functions, or a class or arg). The addon only rewrites pseudo-class selectors, so it cannot reach React Aria's `[data-hovered]`; keeping the attribute is the class route applied to React Aria.
- **Hand-written argTypes are common**: Storybook lets them override inference, and Primer's and Carbon's Button stories write their own. Datum writes them from the spec instead of by hand.
- **A toolbar of globals with a decorator** is Storybook's documented pattern (its examples are theme and locale). Chromatic's modes can snapshot each story per set of globals, which m5 can use for brand, theme, and direction.
- **Pseudo-localization with accents, padding, and brackets** is standard (Android `en-XA`, Microsoft `qps-ploc`, Shopify). Datum's expansion is more aggressive than their usual 30 to 40%, on purpose: Microsoft notes short strings grow proportionally more, and a design system's strings are mostly short labels. Peers pair it with a mirrored pseudo-locale (Android `ar-XB`, Microsoft `qps-plocm`); here the direction toggle with the pseudo-locale on covers that.
- **A sample value beside the default** is JSON Schema's `examples` keyword under another name, and plays the part Storybook's component-level `args` play.

## Links

- Brief: Code generation, Storybook as Home Base, Internationalization, milestone 4.
- ADRs: 002, 003, 004, 017, 019, 020.
- W3C Internationalization, "Text size in translation": https://www.w3.org/International/articles/article-text-size
- Files: `generators/stories/index.ts`, `cli/src/stages/generate-stories.ts`, `storybook/blocks/stories.tsx`, `storybook/blocks/pseudo.ts`, `storybook/.storybook/preview.ts`, `schema/spec.schema.json`, `cli/test/stories.test.ts`.
