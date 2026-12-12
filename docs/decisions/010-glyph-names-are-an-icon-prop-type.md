# ADR 010: A glyph name is a prop of its own type, icon, checked against the icon set

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-07, by Ben Averill, in the milestone 3 review)
- Components: icon

## Context

The Icon component draws one glyph from `icons/icons.yaml`, the curated Lucide set (ADR 009). Its `name` prop holds a glyph name, and so do the props a parent forwards to it: Button's `icon-leading` and `icon-trailing` are passed down as `name: "{icon-leading}"`.

Some facts were already fixed:

- **Four prop types.** The spec schema proposal gave props four types: enum, boolean, string, and number. A glyph name was a string, so `ds validate` had no way to tell it from a label and could not check it.
- **Typed forwarding.** m3-composition requires a `{prop}` passed to a child to have the child prop's type, and for an enum, only values the child accepts.
- **The set owns mirroring.** ADR 009 put each glyph's right-to-left `mirror` flag in `icons/icons.yaml`, so the Icon reads it from the set rather than from a prop.
- **Generators.** Figma (m6) has a component property made for this, instance swap, and React (m4) can type a name as a union of the glyph names.

## Decision

1. **Props gain a fifth type, `icon`**: the name of a glyph in `icons/icons.yaml`. Its default is a glyph name or null, and it has no `values` list: the icon set is the list.
2. **Every glyph name a spec writes out is checked against the set** by `ds validate` and `ds build` (`cli/src/lib/glyphs.ts`): an icon prop's default, and a literal passed to a child's icon prop. A Lucide glyph missing from the set is reported with the command that adds it (`npm run ds -- icon add <name>`); any other name, with the closest glyphs in the set.
3. **A name passed on as `{prop}` needs an icon prop to pass.** The existing same-type rule then carries the check down every level: Button's `icon-leading` is an icon prop, so whatever a screen passes to Button is a glyph name, checked where it is finally written.
4. **An icon prop never becomes a dimension of the resolved table.** Like a string, it changes no token binding, so a component part keeps `{icon-leading}` as a placeholder in every row.

## Alternatives considered

- **A string with a marker, such as `format: glyph`.** It needs the same checks, but the type would still say string, so the same-type rule would let a label be forwarded into a glyph name. Every generator would also have to look at two fields to pick an instance swap or a union type.
- **An enum listing the glyphs.** Each spec would copy the set's names, and every `ds icon add` would have to edit every spec that takes a glyph. The set would stop being the one place glyphs are listed.
- **A slot that takes any component** (Nathan Curtis's `leadingVisual`, which could hold an icon, an avatar, or an image; Figma's instance swap). It is more general, but Button needs only a glyph today, and an open slot would let a parent pass a child of any size or color, which ADR 014 keeps out. A glyph prop is the narrow case of a slot: when a component needs more than a glyph, a slot type can be added beside it, and a Figma instance swap already serves both.
- **No check in the spec, only in generated code.** A misspelled default would pass `ds validate` and fail later in TypeScript, or silently in Figma, far from the line to fix.

## Consequences

- **Easier:** a wrong glyph name fails `ds validate` at its file and line, with the fix. A Figma instance swap and a React union type both follow from the prop's type alone. The accessibility check still accepts only a string prop as the accessible name, so a glyph name can never become one.
- **Harder:** a prop type that depends on a file outside `specs/`. Spec validation now takes the icon set as an input, as it takes the tokens, and skips the glyph checks when the set is missing or broken (validate-icons reports that).
- **Follow-up:** m4-icon generates the React Icon, typing `name` as the union of glyph names and reading each glyph's `mirror` flag from `packages/icons/icons.json`. m6 maps icon props to Figma instance swap properties. m3-adrs adds this decision to the summary of the spec format.

## Links

- [ADR 009: the icon set is a foundation](009-icon-set-in-foundations.md)
- [The spec schema proposal](../proposals/m3-spec-schema.md), decision 7 (prop types)
- `schema/spec.schema.json`, `cli/src/lib/glyphs.ts`, `specs/icon/icon.spec.yaml`, `specs/AGENTS.md`
