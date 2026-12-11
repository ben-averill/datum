# ADR 022: Every story is an accessibility test, and each spec's contract is checked on the rendered component

- Date: 2026-12-11
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-11, by Ben Averill, approving docs/proposals/m5-a11y-tests.md as written, including its dependencies)

## Context

The brief asks that Storybook tests read each spec's accessibility rules, so they are "checked automatically for every generated state", and that Storybook show the results. ADR 015 made those rules testable data: a role, the prop that names the component, the keys that fire each event, the states that block an event, focus while disabled, and the ARIA attribute that announces each state. `ds validate` checks the rules agree with each other and `ds build` checks token contrast, but nothing checked the rendered component.

The proposal (`docs/proposals/m5-a11y-tests.md`) set out what the field does:

- **Everyone surveyed runs axe-core** (or IBM's equivalent) in a real browser: React Spectrum, Primer, Carbon, GOV.UK, MUI. Most turn off page-level rules for isolated components.
- **Only React Aria and Primer test keyboard behavior in code.**
- **axe finds about 57% of issues by volume** (Deque). It cannot tell whether a name comes from the right prop, whether Enter and Space fire press, whether press is blocked while disabled, the tab order, or which attribute announces a state.
- **Storybook 11's tooling** is its Vitest addon with its accessibility addon. The older test runner does not work with Storybook 11 and was archived.
- **Curtis, Frost, and Pitre** each call for accessibility in the spec or the release process; none generates tests from a spec.

## Decision

1. **Storybook's Vitest and accessibility addons run every story as a test in Chromium**, with axe-core on each. The owner approved these dependencies, pinned exactly: `@storybook/addon-vitest` 11.0.5, `@storybook/addon-a11y` 11.0.5, `vitest` 5.1.2, `@vitest/browser-playwright` 5.1.2, and `playwright` 1.66.0, with Storybook moving from 11.0.2 to 11.0.5. `npm run test-storybook` runs them; CI installs Chromium and runs them on every pull request; `pipeline.yaml` shows them as the `test-a11y` stage.
2. **`ds generate` writes each spec's contract into its story file as data** (`const contract`), and an **Accessibility story** renders one instance per case and checks it with `checkContract` (`storybook/blocks/contract.tsx`). The cases are rest, each state a prop turns on, and unnamed when the name prop is optional. Each check is a step in Storybook's Interactions panel:
   - rest has the role and is named by the name prop's example;
   - unnamed is hidden from assistive technology;
   - a state in which a child part is named by one of the component's props (Button's spinner, named by `loading-label`) is named by that prop;
   - each announced state is reported by its attribute, or the native equivalent (a native `disabled` counts as `aria-disabled`), and rest is not;
   - each blocked event is not called by a press or its keys while each blocking state is on (checked first, while no handler has been called);
   - each key fires its event once on rest;
   - Tab reaches a tab stop, and passes over it while disabled when the spec says skipped.
3. **axe runs on every story and fails the test on any violation**, with only the WCAG 2.0 to 2.2 A and AA rules, so page-level best practices (landmarks, a main region, a page heading) do not apply. Because the Combinations story renders every variant and size in every state, one run covers every generated state. A known failure would be marked `todo` on its story, not switched off globally.
4. **Every story runs in five modes:** each brand in each theme at the default density, and the defaults right to left. `storybook/vitest.config.ts` builds one Vitest project per mode from the token build's axes, and passes the mode to Storybook's initial globals, so the toolbar's own decorator applies it. Density changes size, not color or behavior, so it is not repeated.
5. **Icon's `label` gains an `example`** (`Settings`), so the named case has a name to check.

## Alternatives considered

- **axe alone, run by hand in Storybook.** No new runner, but it would not gate pull requests, and it checks none of the rules a spec adds.
- **Storybook's test runner** (Jest and Playwright against a served Storybook). Incompatible with Storybook 11 and archived.
- **Hand-written play functions per component.** Each would restate its spec, and drift from it; the generator writes the contract from the spec, and one checker reads it.
- **Generated assertions written out as code in each story** instead of contract data. Longer story files, and a change to how a rule is checked would regenerate every story; with data, it is a change to one checker.
- **A hidden story per mode.** It would work without a per-mode Vitest project, but would add ten stories per component to the sidebar's data; projects keep the stories as they are.

## Consequences

- A spec change to its accessibility or behavior section changes its story's contract on the next `ds generate`, and CI checks the rendered result in five modes.
- The checks were shown to fail: a wrong focus rule, a key that does not fire press, a press that is not blocked, a wrong announcing attribute, and a low-contrast color each fail with a message naming the rule.
- CI downloads Chromium on every run and takes longer. Locally, `npx playwright install chromium` is needed once.
- Storybook gains the Accessibility and Interactions panels and an Accessibility story per component.
- Automated checks still miss about half of real issues. Screen reader testing by hand stays outside this; m5-agents adds an accessibility checker subagent.
- Follow-up: m5-visual can use the same runner's screenshots; its baselines (Linux in CI, not Windows locally) are its own decision.

## Links

- Proposal: `docs/proposals/m5-a11y-tests.md`
- ADRs: 015 (testable accessibility contract), 017 (React Aria), 021 (generated stories and the toolbar)
- Brief: Composition and Behavior, Core Technical Commitments (Storybook testing), milestone 5
- Files: `storybook/blocks/contract.tsx`, `storybook/vitest.config.ts`, `storybook/.storybook/preview.ts`, `generators/stories/index.ts`, `.github/workflows/`, `pipeline.yaml`
