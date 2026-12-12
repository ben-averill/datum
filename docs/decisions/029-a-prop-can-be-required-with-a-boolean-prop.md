# ADR 029: A prop can be required with a boolean prop

- Date: 2026-12-12
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Proposed (for the owner at the milestone 6 review; it carries out a finding the owner accepted at the milestone 5 review, and adds no dependency)

## Context

At the milestone 5 review the owner accepted the reviewers' findings on Button (ADR 027's follow-up), scheduled as m6-button-fixes. The first: a loading Button without a loading label announces nothing new, so a screen reader user hears no change when an action starts. The finding asked to make `loading-label` required with `loading`, or to say why not.

A spec prop could only be required always (`required: true`, no default) or optional (a default). `loading-label` cannot be required always: most buttons never load, and a label nobody sees would be noise. Nothing in the schema could say "required when loading is true".

## Decision

- A prop may name a boolean prop of the same component in `required-with`. Every use that sets that boolean true must also set this prop. The prop itself stays optional, with `default: null`.
- The schema refuses `required-with` on a required prop. `ds validate` fails when `required-with` names anything but a boolean prop of the component.
- Each generator enforces it in its platform's API. React: the props type is the spec's props intersected with a union, `{ loading?: false; loadingLabel?: string } | { loading: boolean; loadingLabel: string }`, so `loading` (or `loading={isSaving}`, any boolean) without `loadingLabel` fails to compile. The component keeps its fallback for untyped callers: without a loading label the spinner is decorative and the hidden label stays the name (ADR 015).
- Button's `loading-label` is the first use: `required-with: loading`.

## Alternatives considered

- **A built-in loading label, such as "Loading".** The system would ship words of its own to translate, which ADR 015 avoids; and a generic word says less than the app's own ("Saving").
- **A live region announcing a generic pending state**, as React Spectrum does with its own localized string. Same objection, plus a second announcement mechanism to test.
- **A runtime warning only.** It reaches no one who never loads the button in development, and it is not checked by `npm run typecheck`.
- **Make `loading` and `loading-label` one prop** (a string that is the label while loading, null otherwise). It reads well but changes the state model (ADR 015 keeps states as booleans that turn on a state), and every platform would need a string where it expects a flag.

## Consequences

- An app cannot show a loading Button that says nothing new, in typed code.
- A component with several flags can name each in its props; each flag gets its own union, intersected.
- Native generators (later milestones) must enforce it in their own type systems, or check it at runtime where they cannot.

## Industry practice

- Discriminated unions for props that come together are common in typed React systems: TypeScript's handbook recommends them for props that only make sense together.
- Most systems leave a pending button's announcement to the app or ship their own localized string: React Spectrum announces pending with its own text; Primer's `loading` announces an optional `loadingAnnouncement`, "Loading" by default, in a polite live region, and its own issues record that the first announcement can go unspoken.
- Datum keeps app text out of the system (ADR 015), so it requires the app's own words instead.

## Links

- [ADR 015: behavior and testable accessibility](015-behavior-names-a-pattern-and-accessibility-is-testable.md), [ADR 027: review subagents and the Button findings](027-two-read-only-subagents-review-what-validation-cannot-judge.md)
- `schema/spec.schema.json` (prop `required-with`), `cli/src/lib/references.ts`, `generators/react/props.ts` (`requiredWith`), `specs/button/button.spec.yaml`
- [TypeScript handbook: discriminated unions](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions), [React Spectrum Button](https://react-spectrum.adobe.com/react-spectrum/Button.html), [Primer Button](https://primer.style/product/components/button/), [Primer issue 8971](https://github.com/primer/react/issues/8971)
