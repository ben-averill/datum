# Proposal: deprecation and generated migration guides

- Date: 2026-12-28
- Status: Accepted (2026-12-28, Ben Averill), as ADR 042
- Covers: what can be deprecated, how it is marked, what each output does with a deprecated item, the rule for removing one, and the migration guide generated from it

The brief asks for "deprecated tokens kept as aliases with $deprecated metadata and build warnings, so consumers migrate without breaking". It also asks that "every deprecation automatically generates a migration entry with what changed, the replacement, and a before and after example", grouped per release. Its playbook table, and the deprecate, rename, and remove steps in `pipeline.yaml`, all wait on this task. The rule it must enforce: "Nothing can be removed without first being deprecated, and the deprecation lasts at least one minor release."

m7-versioning (ADR 041) gives this task what it needs: a committed snapshot of the API at each release, `releases/<version>.json`. The question "was this deprecated in a release already out?" becomes a lookup in the newest snapshot.

## What exists today

- **No deprecation marker anywhere:** nothing in the token files, the spec schema, or `icons.yaml` can say an item is deprecated.
- **Removals are already major:** `ds release` computes a removed component, prop, value, token, or icon as a major change (a minor before 1.0). Nothing yet stops a removal that was never deprecated.
- **Every output is generated:** so a deprecation marked once in a source can reach the CSS, TypeScript, React, Figma, docs, manifest, and DESIGN.md in one `ds sync`.
- **Both components are `draft`:** Button and Icon have not been declared dependable yet (ADR 016's status levels).

## What others do

- **DTCG 2025.10** defines `$deprecated` on a token or a group: `true`, or a string saying why and what to use instead. A group's `$deprecated` applies to every token in it, unless a token sets `false`.
- **Style Dictionary** has no built-in rendering of `$deprecated`. Its own example reads a custom attribute in custom templates and writes a comment into each output.
- **Primer** marks a live but superseded token with `$deprecated`, and records each removal or rename in `removed.json`: old name to new name, or `null`.
- **Polaris** ships codemods (`polaris-migrator`) to rewrite uses. Codemods are out of scope here; the manifest and the migration guide give an agent what it needs to make the same edits.

## Proposal

### 1. What can be deprecated

- **Tokens:** any bindable token (semantic or shared tier). Primitives and brand slots are internal and can change freely, as ADR 041 already treats them.
- **Components, props, and enum values.**
- **Icons.**

Skills are left out: they are written by hand for this repository's current API, and `ds validate` already fails a skill that names something gone.

### 2. How it is marked

The release an item was deprecated in is never written by hand: it is read from the snapshots, the first one that records it as deprecated.

- **Tokens, DTCG's own field:** `$deprecated` with a string, the reason, written for people. A replacement, when there is one, goes in `"$extensions": { "org.datum.replaced-by": "color.text.primary" }`.
  - A **rename** keeps the old name as an alias: its `$value` becomes `"{color.text.primary}"`, as the brief asks.
  - A deprecation **without a rename** keeps its value, and may still name a replacement that looks different.
  - In a modifier, the marker goes in every context file, as the shared-tier marker does; `ds validate` fails when they disagree.
- **Specs:** a `deprecated` block on the component, a prop, or an enum value:

  ```yaml
  props:
    size:
      type: enum
      values: [sm, md, lg, xl]
      deprecated-values:
        xl: { reason: The largest size is no longer in the type scale., replacement: lg }
  ```

  A component or prop takes `deprecated: { reason, replacement }` the same way. `replacement` names a component, a prop of the same component, or a value of the same prop, and `ds validate` checks it exists and is not itself deprecated. An optional `migration` field holds a note for what cannot be generated, such as props that map differently.
- **Icons:** `deprecated: { reason, replacement }` on the glyph's entry in `icons/icons.yaml`.

### 3. What each output does with a deprecated item

| Output | A deprecated item |
| --- | --- |
| CSS | The variable stays, with a comment naming the replacement. CSS has no deprecation mechanism. |
| TypeScript tokens | `/** @deprecated ... */` on the token, so editors strike it through. |
| React | `@deprecated` on the prop in the props interface, and on a deprecated component's export. In development only, a `console.warn` the first time a deprecated component, prop, or value is used, naming the replacement. |
| Figma | Variables are hidden from publishing (the Plugin API's `hiddenFromPublishing`): files already bound to them keep working, but library users no longer see them in the picker. Descriptions of variables and components start with "Deprecated: use ...". |
| Component docs and Storybook | A banner on a deprecated component's page; a marker beside each deprecated prop, value, and token, with the replacement and the release it was deprecated in. |
| Manifest | `deprecated: { reason, replacement, since }` on each deprecated component, prop, value, token, and icon, so an agent avoids them. |
| DESIGN.md | Deprecated tokens are left out, so an agent never picks one up as design context. |

The `since` in docs and the manifest is the first release that shipped the deprecation, or "unreleased".

### 4. Warnings for Datum's own uses

- **In this repository:** a spec that binds a deprecated token, places a deprecated component, or sets a deprecated prop or value builds with a warning at each use, naming the replacement. That is the brief's "build warnings". The deprecate playbook already sends you to Architecture / Dependencies first, to see those uses.
- **A skill** that names a deprecated item fails `ds validate`, as it would for a removed one: skills teach the current API.

### 5. Removal needs a deprecation that has shipped

- **The rule:** removing a component, prop, value, token, or icon that the newest snapshot holds is allowed only if that snapshot already records it as deprecated. So the deprecation went out in a release, and the removal comes in a later one. `ds validate` fails at once when you delete it from the source, naming the release it is still live in. `ds release --check` holds the same rule.
- **"At least one minor release" follows:** a deprecation is a minor release; the removal after it is computed as a major (a minor before 1.0).
- **Not yet released:** an item added since the last release is not in the snapshot, so it can be removed freely.
- **Draft components are exempt:** a component that was `draft` in the newest snapshot can lose props, values, or the whole component without a deprecation. Its API changes count as minor rather than major. `draft` already means "not yet dependable". Today that covers Button and Icon, so they can keep changing until they are declared `beta` or `stable`. Tokens and icons have no status, so the rule always applies to them.

### 6. The migration guide is generated

- **`packages/docs/migration.md`,** written by `ds generate` from the snapshots and the current sources, grouped by release, newest first, with Unreleased at the top. Each entry has:
  - what was deprecated, and why (its `reason`);
  - the replacement;
  - a before and after example, generated: for a token, `var(--old)` to `var(--new)` and the TypeScript name; for a prop or value, `<Button size="xl" />` to `<Button size="lg" />`; for a component, the tag. The optional `migration` note follows when there is one.
- **Removals:** removed items get an entry under the release that removed them: what it was, the release that deprecated it, and its replacement.
- **Where it shows:** a Storybook page, **Architecture / Migration**, beside Releases; `llms.txt`; and the manifest's links. The changelog gains **Deprecated** and **Removed** headings, each item linking to its migration entry. A deprecation is computed as a minor change.
- **Snapshots:** each one also records each item's deprecation (reason and replacement), so later guides still have the text after the item is gone. A snapshot without the field, such as 0.1.0's, reads as nothing deprecated.

### 7. Pipeline and playbooks

- **No new stage.** `ds validate`, `ds build`, and `ds generate` gain the checks and outputs above, and `migration.md` is one more `packages/docs/` output.
- **Playbooks:** the deprecate, rename, and remove steps lose their `needs: m7-deprecation` and gain the real steps: mark it, read the warnings, check the migration entry.

## Decisions for the owner

1. **What can be deprecated: bindable tokens, components, props, enum values, and icons** (1). Skills are left out.
2. **How it is marked: DTCG's `$deprecated` with an `org.datum.replaced-by` extension for tokens, and a `deprecated` block in specs and `icons.yaml`; the release is read from the snapshots** (2). The alternative is a separate file listing every deprecation, as Primer does for removals.
3. **What consumers see** (3), and in particular two choices:
   - **a development-only `console.warn` in React.** The alternative is the JSDoc marker only, which editors show but a running app does not;
   - **deprecated Figma variables hidden from publishing.** The alternative is a description only, which leaves them in the picker.
4. **Warnings for this repository's own uses; an error for a skill** (4).
5. **Removal only after a released deprecation, with draft components exempt** (5). The alternative applies the rule to draft components too, which would make Button and Icon carry deprecations before they are declared dependable.
6. **A generated migration guide, grouped by release, with generated before and after examples and an optional note** (6).

## If you approve

- **Schemas:** `deprecated` and `deprecated-values` in `schema/spec.schema.json`; `deprecated` in the icon set's schema; the token checks for `$deprecated` and `org.datum.replaced-by`.
- **Code:** the checks in `ds validate` (replacement exists, markers agree across contexts, the removal rule, skills); each output's handling (CSS, TypeScript, React, Figma, docs, manifest, DESIGN.md); snapshots and the changelog gain deprecations; `migration.md` in the docs generator.
- **Storybook:** Architecture / Migration, the component page banner, and the markers.
- **Tests:** a fixture deprecation of each kind through every output; the removal rule, the draft exemption, and the snapshot reading; the snapshots updated.
- **Docs:** `tokens/AGENTS.md`, `specs/AGENTS.md`, AGENTS.md, the brief, and the playbook steps; an ADR.
- **No dependency** is added, and no real deprecation: the repository has nothing to deprecate yet, so the fixtures carry the examples.

## Sources

- Design Tokens Format Module 2025.10, `$deprecated`: https://www.designtokens.org/tr/drafts/format/
- Style Dictionary's tokens deprecation example: https://github.com/style-dictionary/style-dictionary/tree/master/examples/advanced/tokens-deprecation
- Primer primitives, token authoring (`$deprecated` and `removed.json`): https://github.com/primer/primitives/blob/main/contributor-docs/agents/token-authoring.md
- Figma Plugin API, `Variable.hiddenFromPublishing`: https://www.figma.com/plugin-docs/api/Variable/
- Polaris migrator: https://github.com/Shopify/polaris/tree/main/polaris-migrator
