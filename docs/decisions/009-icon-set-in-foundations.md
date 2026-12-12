# ADR 009: The icon set is a foundation, and the Icon component lives in Components > Media

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-07, by Ben Averill, in the milestone 3 review)
- Components: icon

## Context

Two things go by the name "icon", and they change for different reasons:

- **The icon set**: which glyphs exist, what each one looks like, and whether it flips in right-to-left layouts. It grows one glyph at a time and is shared by every component that draws a symbol.
- **The Icon component**: its props (name, label, size), its token bindings (`icon.size.{size}`), and its accessibility contract (role `img` when labeled, hidden when not). It changes like any other component, through its spec.

Some facts were already fixed before this decision:

- **The brief.** It asks for an open-source set with a license that permits redistribution, size tokens tied to the type scale, and an Icon component that Button composes. It also says icons that imply direction declare whether they mirror in right-to-left layouts.
- **Categories.** m3-category grouped components by purpose, never by atomic level. Data Display described itself as "content and information, including icons and imagery", so Icon would have sat beside tables and badges.
- **Owner's choices.** The owner chose Lucide (`lucide-static`), with a curated list kept in the repo and a `ds icon add <name>` command to grow it.

Lucide 1.88.0 is ISC licensed, with MIT for the glyphs that came from Feather; both permit redistribution with the notice. It has 2,181 glyphs under current names, plus 325 old names kept as exact copies.

## Decision

1. **The icon set is a foundation, beside tokens.**
   - It is authored in `icons/icons.yaml` (schema `schema/icons.schema.json`): Lucide names, each with a `mirror` flag.
   - `ds validate` checks every name against the pinned Lucide release. An old name is reported with its replacement; an unknown one with the closest names.
   - `ds build` writes `packages/icons/` (`icons.json` and Lucide's `LICENSE`), committed like `packages/tokens/` and checked for drift in CI.
   - Storybook shows the set under Foundations > Iconography: every glyph, the icon size tokens, and the usage rules.
2. **The Icon component is a component, in a new Media category.**
   - `specs/categories.yaml` gains `media` ("Show icons, images, and avatars"), after Data Display, which now describes structured content.
   - The Icon spec names `category: media`, so Storybook lists it at Components > Media > Icon. Image and Avatar join it later.
3. **The mirror flag belongs to the glyph, not to the Icon spec.**
   - This refines the brief's "declare in their spec": the flag lives in the icon set, the only place that knows each glyph.
   - Every component that draws a glyph mirrors it the same way, and the Icon component reads the flag rather than taking a prop for it.
4. **`ds icon add <name...>` is how the set grows.**
   - It accepts current Lucide names only, judges `mirror` from the name, and prints its reason.
   - Names pointing along the line of text mirror: left, right, first, last, undo, redo, reply, forward, indent, outdent, log in and log out, send. Media transport controls never mirror.
   - `--mirror` and `--no-mirror` override the judgment.
   - It adds the glyph to `icons/icons.yaml` in alphabetical order and rebuilds `packages/icons/`. Nothing is written when any name fails.

## Alternatives considered

- **Keep Icon in Data Display, with no separate set.** The set would have had no home of its own, and its rules would have been split across component pages. Data Display would have mixed structured content (tables, lists) with media.
- **Icon set only under Components > Media.** This mixes the catalog of glyphs with one component's API. Button and later components draw glyphs too, so the set would look like it belongs to Icon alone.
- **Ship all of Lucide.** This saves a step per glyph but gives up review: each glyph's mirror flag would go unchecked, and the generated outputs (React, Figma components) would carry 2,181 glyphs nobody chose. The owner chose a curated list.
- **A `mirror` prop on the Icon spec.** Every use would have to remember it. Two uses of the same arrow could disagree, and components that draw glyphs without Icon would have no rule at all.

## Consequences

- **Easier:**
  - Adding a glyph is one command, checked against Lucide, with its RTL behavior decided and shown in the pull request diff.
  - Moving a component between categories stays a one-field change. Icon's move touched only its spec, and Button still composes it by name.
- **Harder:**
  - The curated list must grow as specs need glyphs.
  - The name-based mirror judgment can be wrong for an unusual name, so reviewers check the flag that `ds icon add` prints.
- **Follow-up work:**
  - m3-icon-spec: the real Icon spec names `category: media`.
  - m3-errors could check that a literal glyph name passed to Icon (`props: { name: check }`) is in the set.
  - m4: the Icon component reads `packages/icons/icons.json` and mirrors flagged glyphs under `dir="rtl"`, as the Iconography page already does.
  - m6: Figma components come from the same package.
  - Later: the Media category holds Image and Avatar.

## Links

- [Product brief](../product-brief.md): Internationalization, and Icon and Typography Tokens
- `icons/icons.yaml`, `schema/icons.schema.json`, `cli/src/lib/icons.ts`, `cli/src/commands/icon.ts`
- `specs/categories.yaml`, `storybook/pages/Foundations/Iconography.mdx`
- [ADR 008](008-token-outputs.md), whose committed-package rule `packages/icons/` follows
