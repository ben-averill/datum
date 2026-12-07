# ADR 017: Generated React components build on React Aria Components, styled by generated CSS on its data attributes

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-07, by Ben Averill, approving the milestone 4 headless proposal as written, including the react-aria-components dependency)

## Context

Milestone 4 generates React components from the specs. Some facts were already fixed:

- **The brief** asks that interactive components be built on a headless primitive, React Aria or Radix, with Datum's own styling on top, recorded in an ADR in milestone 4.
- **Specs stay platform neutral** (ADR 015): a spec names a WAI-ARIA pattern, its events (`press`), and its states from a fixed set (hover, pressed, focus-visible, loading, disabled; ADR 012). Each platform's generator maps those to its primitive.
- **Each component owns its styling** (ADR 014), and every value comes from a token (principle 4). Token CSS sits in the `datum.tokens` cascade layer (ADR 008).
- **The milestone 3 review** set Button's behavior: native disabled (skipped), and a loading state that keeps focus, width, and name with the spinner centered over hidden content (ADR 015).
- **The field in 2026:** shadcn/ui made Base UI its default in July 2026, keeping Radix as an option. Base UI reached 1.0 in December 2025. Radix is maintained but slower. React Aria Components (Adobe, Apache-2.0) underlies Spectrum 2.
- **Dependencies** beyond the core stack need the owner's approval (AGENTS.md).

The proposal `docs/proposals/m4-headless.md` compares the candidates and gives the sources.

## Decision

1. **Generated React components build on React Aria Components** (`react-aria-components`, pinned to an exact version), using its components layer. A pattern it lacks may use React Aria's hooks for that component alone.
2. **Spec concepts map to React Aria directly.** States become its data attributes (`data-hovered`, `data-pressed`, `data-focus-visible`, `data-pending`, `data-disabled`), `press` becomes `onPress`, `loading` becomes `isPending`, and `disabled` becomes `isDisabled`.
3. **Styles are generated plain CSS** in a `datum.components` layer after `datum.tokens`: part names as class names, variant props as data attributes on the root, states as React Aria's attributes in the spec's precedence order, and every value a token custom property.
4. **A component's API is its spec's props and events**, plus a forwarded ref and `aria-*` or `data-*` attributes; no `className` or `style`.
5. **Loading is announced as React Aria announces it:** `aria-disabled` with a live announcement and the spinner's label in the button's name. The Button spec's `accessibility.states.loading` changes from `aria-busy` to `aria-disabled` in m4-button, and its label is hidden with `opacity: 0` so it stays in the accessible name.

   Refined in m4-button, with the owner: the system ships no words of its own for loading, since it has no translations. The Button spec gains an optional `loading-label` string, the app's text like `label`. When it is set, the spinner (Icon) is named by it and the hidden content leaves the accessible tree, so the button's name is the loading label ("Saving"), and React Aria announces it when loading starts and the label when it ends. When it is not, the spinner is decorative and the name stays the label. A progressbar labelled by the button's own label was rejected because the name would read twice. This follows Nathan Curtis (loading text is content, so it is a prop in the spec) and TJ Pitre (an explicit, described contract); Brad Frost's system-carries-the-burden view points to a built-in translated default, which can come later with the prop kept as an override.

## Alternatives considered

- **Radix Primitives.** Widely used, but it has no Button primitive, no interaction-state attributes, and slowing development; its largest consumer changed its default away from it this year.
- **Base UI.** The strongest alternative, actively developed by Radix's original authors. Its Button has no pending state and exposes only `data-disabled`, so the generator would rebuild the loading behavior and map hover and pressed to pseudo-classes that differ on touch.
- **React Aria hooks with generated markup.** Full control of the DOM, but much more generated code per component, with no gain for the components milestone 4 builds.
- **No library: native elements and hand-written behavior.** Fine for Button alone, but every later pattern (menus, dialogs, comboboxes) would need its own tested keyboard, focus, and announcement code, which is what a headless library is for.
- **Web components**, as Brad Frost proposes for a framework-agnostic system. The brief targets React, no headless web-component library matches React Aria's coverage, and Datum's framework-agnostic layer is already the specs and tokens.
- **Keep `aria-busy` for loading.** It matches the milestone 3 spec, but React Aria does not set it, screen reader support for it on a button is inconsistent, and adding it beside React Aria's announcement would signal the same change twice.
- **Accept `className` and `style`.** Common, but it lets consumers restyle a component outside its tokens, and removing them later would be a major release where adding them is a minor one.

## Consequences

- **Easier:**
  - The spec's states layer becomes CSS selectors with no translation.
  - Keyboard, pointer, touch, focus, and announcement behavior comes tested from Adobe.
  - Locale and direction (m4-rtl) come from React Aria's provider.
- **Harder:**
  - A new runtime dependency, and its upgrades, for every consumer of the React package.
  - Generated CSS depends on React Aria's data attribute names; a rename upstream is a generator change.
  - Consumers who need a visual change must ask for a prop or token rather than pass a class.
- **Follow-up:**
  - m4-icon generates Icon without React Aria (it is not interactive).
  - m4-button generates Button on React Aria's `Button`, and makes the loading change in decision 5, with a note in ADR 015 (done).
  - If the system ships translations, a built-in default loading label can fill in when the app sets none.
  - m4-rtl and m4-stories use React Aria's locale provider for direction.

## Links

- [Proposal: the headless primitive](../proposals/m4-headless.md)
- [ADR 008: token outputs](008-token-outputs.md), [ADR 012: layered bindings](012-layered-bindings-in-a-fixed-order.md), [ADR 014: props across boundaries](014-only-props-cross-a-component-boundary.md), [ADR 015: behavior and accessibility](015-behavior-names-a-pattern-and-accessibility-is-testable.md)
- [The brief](../product-brief.md), Composition and Behavior, and Milestones (4)
- `specs/button/button.spec.yaml`, `specs/icon/icon.spec.yaml`
