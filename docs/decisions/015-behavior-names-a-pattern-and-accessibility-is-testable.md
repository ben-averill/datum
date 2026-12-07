# ADR 015: Specs name a WAI-ARIA pattern for behavior and state accessibility as rules the tests verify

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-07, by Ben Averill, in the milestone 3 review, with Button's disabled and loading behavior set to the industry default)

## Context

Generated components need behavior (what pressing does, which keys work, where focus goes) and accessibility (role, name, announced states, contrast) that tests can check for every generated state.

Some facts were already fixed:

- **The brief** (Composition and Behavior), as first written, said each spec names the headless primitive it wraps, "for example React Aria button", and lists the keyboard, focus, and ARIA rules the tests verify. Storybook tests read those rules from the spec.
- **The brief also says specs are platform neutral**, with no React-specific terms, so native generators can read them.
- **The headless library** (React Aria or Radix) is an M4 decision with its own ADR.
- **The accepted proposal** (decision 7) keeps events out of props.
- **WCAG 2.2 AA** sets the floor for contrast: 4.5 for text, 3 for non-text.

## Decision

1. **`behavior.pattern` names a WAI-ARIA Authoring Practices pattern** (button, link, dialog, and so on) or `none`, never a library. Each platform's generator maps the pattern to its headless primitive: React to React Aria or Radix (the M4 ADR), a native platform to its own controls. The brief now says the same.
2. **ARIA is the vocabulary, from closed lists.** Patterns, roles, keys, and state attributes are enums in the schema. ARIA is the cross-platform standard, native accessibility APIs map to it, and a closed list means every generator and test handles every value a spec can use.
3. **Events live in `behavior.events`, not props.** Each event lists the states that block it (`press` is blocked by disabled and loading), so "press does nothing while disabled" is a testable rule.
4. **The accessible name comes from a string prop**, named in `accessibility.name`.
   - It must be required on an interactive component.
   - On a non-interactive one, an optional name means the component is decorative and hidden when that prop is unset. This is how Icon sits inside Button.
5. **Focus treatment is checked against the bindings.**
   - A tab stop needs the focus-visible state with `focus-ring-color` and `focus-ring-width` bound.
   - A disabled interactive component must say whether it stays focusable or is skipped. The schema sets no default; each spec chooses.
   - Button follows the industry default, the native disabled button: a disabled Button leaves the tab order (`disabled: skipped`), still announced with `aria-disabled` where it is reached. Its usage guidance says to explain nearby what would enable it, and to prefer loading over disabling while an action runs.
   - A loading Button is not disabled: it keeps its focus and width, ignores presses, and is announced with `aria-disabled` (changed from `aria-busy` in m4-button, as ADR 017 decided, because React Aria announces it that way), so focus never drops to the page in the middle of an action. Its spinner sits over the label, which stays in place but hidden (MUI, Atlassian, and React Spectrum's pending state do the same). Its accessible name stays the label, unless the app sets a `loading-label` (such as Saving), which then names the spinner and becomes the button's name until loading ends (added in m4-button at the owner's request, after Nathan Curtis's content-as-props and TJ Pitre's explicit contracts).
6. **Every state a prop turns on is announced by one ARIA attribute** (Button's disabled and loading both use `aria-disabled`; ADR 017), and only those. Interaction states such as hover are never announced.
7. **Contrast minimums are declared per spec in `accessibility.contrast`** and checked on the resolved table (ADR 013). The schema rejects values below WCAG AA, and the AA floor applies when the field is left out.
8. **The rules are checked for consistency** by `ds validate` (`cli/src/lib/accessibility.ts`):
   - names, roles, and their props
   - keys against events
   - focus rules against interactivity and states
   - announced states against the props that turn them on
   - nothing interactive on a non-interactive component

## Alternatives considered

- **Name the headless primitive in the spec**, as the brief first said. It is direct for React, but it puts a library name in a platform-neutral file, and it would have to change if M4 picks Radix over React Aria, or for every native generator.
- **Free-form accessibility notes.** Easier to write, but a test cannot verify prose, and the brief asks for rules the tests read.
- **A system-wide default for disabled focus.** It is simpler for authors, but the right answer differs between components, and a component that must stay reachable to explain itself needs a way to say so.
- **Keep disabled buttons focusable with `aria-disabled`.** Keyboard and screen reader users could then find the button and learn why it is unavailable, and some accessibility writers recommend it. But it is the exception in established systems, which use the native disabled button, and every platform would have to block presses and style the state by hand. The owner chose the industry default in the milestone 3 review; a component that must stay reachable can still choose `focusable`.
- **A spinner beside a visible label while loading.** The label stays readable, but the button changes width when loading starts, moving whatever sits beside it.

## Consequences

- **Easier:**
  - Specs stay platform neutral.
  - M5's accessibility tests read concrete rules (keys, events, focus, announced states, minimums) from each spec.
  - A wrong or inconsistent contract fails `ds validate` with the fix.
- **Harder:**
  - Each generator owns a pattern-to-primitive mapping.
  - A behavior outside the APG patterns needs a schema change.
  - A loading button stays focusable, so it must ignore presses in code rather than through the native `disabled` attribute.
- **Follow-up:**
  - M4's headless primitive ADR maps each pattern used to React Aria or Radix.
  - M4 renders a disabled Button as a native disabled button, and a loading one with `aria-disabled`, its content hidden but laid out, and the spinner centered over it (done in m4-button).
  - M5's tests verify every rule in every generated state.

## Links

- [Proposal: the spec format](../proposals/m3-spec-schema.md), decision 7
- [ADR 013: the resolved table](013-specs-expand-into-a-resolved-table.md), [ADR 014: props across boundaries](014-only-props-cross-a-component-boundary.md)
- [The brief](../product-brief.md), Composition and Behavior
- `schema/spec.schema.json`, `cli/src/lib/accessibility.ts`, `specs/button/button.spec.yaml`, `specs/AGENTS.md`
