---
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

Datum ships each release as a GitHub Release, not on npm: install its packages from their tarballs. Use the version in the manifest's `release` field (the version these references describe) for `<version>`:

```sh
npm install \
  https://github.com/ben-averill/datum/releases/download/v<version>/datum-tokens-<version>.tgz \
  https://github.com/ben-averill/datum/releases/download/v<version>/datum-react-<version>.tgz
```

Add `datum-icons-<version>.tgz` only to read the glyph data itself; the React package already draws its icons. React 19 is a peer dependency. Every release, with its changes, is listed at https://github.com/ben-averill/datum/releases. Read the docs for the version you install, not the latest: each release's Storybook and Markdown docs are at https://ben-averill.github.io/datum/v<version>/, with its own `llms.txt`.

## 2. Load the styles, tokens first

Datum's CSS comes in two files, imported once at the app's entry, in this order:

1. The tokens: `@datum/tokens/css/datum.css`. It declares every token as a CSS variable, in the `datum.tokens` layer.
2. The components: `@datum/react/styles.css`, in the `datum.components` layer.

```tsx
import '@datum/tokens/css/datum.css';
import '@datum/react/styles.css';
import { Button } from '@datum/react';

<Button label="Save" />
```

The two cascade layers keep Datum below the app's own unlayered CSS, so an app style wins without `!important`. If components render unstyled, one of the two files is missing or the order is reversed.

## 3. Choose a brand, theme, and density

Three attributes choose the values, on `html` or on any element:

| Attribute | Values | Default |
| --- | --- | --- |
| `data-brand` | a, b | a |
| `data-theme` | light, dark | light |
| `data-density` | comfortable, compact | comfortable |

- With none set, the defaults apply.
- They nest in any order: a `data-theme="dark"` panel inside a light page is dark, whatever else is set.
- The brands are placeholders. A fork of Datum replaces their values in its tokens and keeps the attributes.

Follow the user's system theme by setting `data-theme` from `prefers-color-scheme`, and keep their choice if the app lets them pick.

## 4. Style the app's own UI with Datum's tokens

For layout and the app's own elements, use the CSS variables of the tokens a component may bind: the semantic and shared tiers, listed under `tokens` in the manifest, each with its `cssVar`. They change with the brand, theme, and density.

```css
.panel {
  background: var(--color-surface-raised);
  color: var(--color-text-default);
  padding: var(--space-md);
  border-radius: var(--radius-md);
  font: var(--typography-body-md);
  letter-spacing: var(--typography-body-md-letter-spacing);
}
```

- Text on a surface: `--color-text-default`, or `--color-text-muted` for secondary text.
- Never use a primitive (such as a raw palette step or `--dimension-size-8`): those do not follow the axes, and Datum's tiers keep them out of components.
- A typography token is a `font` shorthand; set its letter spacing from the matching `-letter-spacing` variable.

## 5. Give the agent the design context

Copy [references/DESIGN.md](references/DESIGN.md) to the project's root as `DESIGN.md` when the project uses the default brand, so agents writing UI read its values and rules. For brand b, use Datum's `packages/design/b/DESIGN.md` instead.

## Check

- A Button renders with the primary background and its focus ring shows on Tab.
- Setting `data-theme="dark"` on `html` switches every Datum surface.
- No Datum CSS variable in the app's CSS is a primitive.
