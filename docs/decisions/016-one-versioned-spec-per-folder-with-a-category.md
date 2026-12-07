# ADR 016: Each component is one versioned YAML spec in its own folder, with typed props and a purpose-based category

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-07, by Ben Averill, in the milestone 3 review)

## Context

ADR 002 made YAML specs the source of every component, and ADRs 012 to 015 cover what a spec's bindings, table, composition, and contracts mean. What remains is the file around them: where a spec lives, how it says which schema it follows, what kinds of props it has, when guidance is required, and how it is filed in Storybook.

Some facts were already fixed:

- **The brief** asks for:
  - one component per folder (`/specs/button/button.spec.yaml`), with matching names in every output
  - a JSON Schema that is a first-class, versioned artifact
  - a status of draft, beta, or stable
  - usage guidance, required before stable (the completeness check)
  - components grouped by purpose, not atomic level, with each spec declaring its category so navigation is generated from it
- **The owner accepted the spec format proposal** (`docs/proposals/m3-spec-schema.md`) as written, including decisions 1, 7, and 8, which this ADR records.

## Decision

1. **One folder per component:** `specs/<name>/<name>.spec.yaml`, with `name: <name>` inside. Names are lowercase words joined by hyphens, for components, parts, props, and values. `ds validate` reports a spec outside its folder, or a name that does not match it.
2. **Each spec starts with `schema: 1`**, the major version of `schema/spec.schema.json` it is written for. An incompatible schema change raises the version, and `ds validate` names every spec still on the old one. The field is `schema`, so `version` stays free for a component's own release version in M7.
3. **Props have five types:**
   - `enum`, `boolean`, `string`, and `number`
   - `icon`, a glyph name from the icon set (ADR 010)

   Each has a description and either a default or `required: true`. `default: null` makes a non-boolean prop optional and unset until used. Events are not props (ADR 015), and props use no framework terms (onClick, className, children).
4. **Usage guidance is optional while draft and required once beta or stable:** `usage.do` and `usage.dont`, a few short items each. This is the brief's completeness check, applied one status earlier so stable is never the first time guidance is written.
5. **Every spec names a `category`**, an id from `specs/categories.yaml`:
   - The categories are actions, forms, navigation, feedback, data-display, media, and layout, in sidebar order (media came with ADR 009).
   - `ds progress` generates the Storybook navigation from the specs, so moving a component is a change to its `category` field alone.
   - Adding or reordering categories is an edit to that file.

## Alternatives considered

- **One flat file per component** (`specs/button.spec.yaml`). It is simpler, but a component later gains a long-form MDX page and other files beside its spec (the brief's documentation strategy), and a folder keeps them together.
- **No schema version in the file**, relying on the repo's schema. An incompatible change would then break every spec at once, with no way to tell which ones were written for the old shape.
- **Glyph names as strings** (the proposal's four types). ADR 010 explains why a fifth type replaced them.
- **Usage required only at stable**, as the brief's check says. A component can then reach beta, the status consumers start using, without any guidance.
- **Categories by atomic level** (atoms, molecules, organisms), or **a folder per category**. The brief rules out atomic levels for navigation. Folders would make recategorizing a move that renames every path, where a field is a one-line change.

## Consequences

- **Easier:**
  - Every output can mirror the component's name and folder.
  - Schema changes can be rolled out spec by spec.
  - Storybook's Components section and its Overview page come from the specs and `categories.yaml`, and never drift from them.
- **Harder:**
  - A schema version bump needs a migration of every spec on the old version.
  - Beta specs must carry guidance before anyone can depend on them.
- **Follow-up:**
  - M4's story generator titles each component from `storybook/.generated/navigation.json`.
  - M7's docs read `usage` and long-form MDX beside each spec.
  - `ds new component`, in the brief's CLI list but in no milestone's tasks yet, scaffolds this layout from a template.

## Links

- [ADR 002: spec-first](002-spec-first.md), [ADR 009: the icon set and the Media category](009-icon-set-in-foundations.md), [ADR 010: glyph names are an icon prop type](010-glyph-names-are-an-icon-prop-type.md), ADRs [012](012-layered-bindings-in-a-fixed-order.md), [013](013-specs-expand-into-a-resolved-table.md), [014](014-only-props-cross-a-component-boundary.md), and [015](015-behavior-names-a-pattern-and-accessibility-is-testable.md)
- [Proposal: the spec format](../proposals/m3-spec-schema.md), decisions 1, 7, and 8
- [The brief](../product-brief.md), Layer 2, Information Architecture, Documentation Strategy, and Agent-Friendly Repo Conventions
- `schema/spec.schema.json`, `schema/categories.schema.json`, `specs/categories.yaml`, `specs/AGENTS.md`
