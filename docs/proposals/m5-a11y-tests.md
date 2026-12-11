# Proposal: milestone 5, accessibility tests for every generated state

- Date: 2026-12-11
- Status: Accepted (2026-12-11, by Ben Averill, as written, including the dependencies in decision 1). Recorded in ADR 022.
- Covers: what runs the tests, what they check, which dependencies that needs, and what m5-a11y-tests builds

The brief asks that "Storybook tests read those rules from the spec, so accessibility requirements are checked automatically for every generated state", and that Storybook show accessibility test results for each component. Each spec already states its rules (ADR 015): a role, the prop that names it, the keys that fire each event, the states that block an event, whether it is a tab stop and what happens to focus while disabled, the ARIA attribute that announces each state, and contrast minimums. `ds validate` checks those rules agree with each other, and `ds build` checks contrast on every token combination. Nothing yet checks that the rendered component does what its spec says.

That needs a real browser and an accessibility engine, and neither is in the approved stack (TypeScript, React, Storybook, Vite, Style Dictionary, yaml, ajv).

## What the people we follow say

- **Nathan Curtis** makes accessibility a section of every component spec, led by how each element is announced to a screen reader, with focus order and announcement order beside it. He defers to accessibility specialists on the auditable requirements and does not describe automating them.
- **Brad Frost**'s governance process has the team test each new component for accessibility before release, beside content, browser, and responsive checks. More recently he has suggested AI-assisted accessibility review.
- **TJ Pitre** wants variant annotations to carry their ARIA (a disabled variant names `aria-disabled`), and his design system contracts proof of concept requires an `aria-label` prop and a contrast level. Its README is plain that a visual check proves neither behavior nor accessibility.
- **None of them generates tests from a spec.** Datum would go one step further than each: Curtis's announcement rules and Pitre's per-state ARIA, written as machine-readable contracts, then turned into tests.

## What the field does

| System | Engine | Tests keyboard and focus behavior in code |
| --- | --- | --- |
| React Spectrum / React Aria | Jest and Testing Library; ARIA pattern testers; axe through Playwright; Chromatic | Yes, the most thorough; screen readers by hand |
| GitHub Primer | axe-core in Playwright against Storybook, and in Vitest | Yes, with `userEvent` |
| IBM Carbon | IBM Equal Access checker in Playwright | Partly: tabs to the button, does not press it |
| GOV.UK Frontend | axe through Puppeteer, WCAG 2.0 to 2.2 | No keyboard helpers seen; assistive technology by hand |
| MUI | Vitest browser mode with Playwright and axe-core | Playwright end-to-end tests |

Everyone runs axe-core (or IBM's equivalent) in a real browser, and most turn off page-level rules such as "content is inside a landmark", which an isolated component cannot meet. Only React Aria and Primer clearly test keyboard behavior in code.

**What axe can and cannot see.** Deque reports that axe-core rules found 57% of issues by volume in first-time audits. GOV.UK's 2017 test of ten tools found 29% of deliberate barriers that no tool caught. Of Datum's spec rules, axe checks that a role is valid, that a name exists, that ARIA attributes are valid, and contrast. It cannot check that the name comes from the declared prop, that Enter and Space fire press, that press does nothing while disabled or loading, the tab order, or which attribute announces each state. Those are the rules a spec adds, so they need tests of their own.

**Storybook's current tooling.** For Storybook 11, Storybook recommends its Vitest addon with its accessibility addon. The Vitest addon turns every story into a test in a real Chromium, through Vitest's browser mode and Playwright, with no Storybook server running; the accessibility addon runs axe-core on each, and a violation fails the test when set to `error`. The older test runner does not work with Storybook 11, and its repository was archived on 19 November 2026.

## Decisions needed from you

Each has a recommendation. Approving this proposal as written accepts all of them, including the dependencies in decision 1.

1. **Run the tests with Storybook's Vitest and accessibility addons.** Every story becomes a test in Chromium, and axe-core runs on each. Dependencies, pinned exactly:

   | Package | Version | Why |
   | --- | --- | --- |
   | `@storybook/addon-vitest` | 11.0.5 | Turns stories into Vitest tests |
   | `@storybook/addon-a11y` | 11.0.5 | Runs axe-core (4.14) on each story; shows results in Storybook's Accessibility panel |
   | `vitest` | 5.1.2 | The test runner, in browser mode |
   | `@vitest/browser-playwright` | 5.1.2 | Drives Chromium for Vitest |
   | `playwright` | 1.66.0 | Chromium itself; CI installs it with `npx playwright install --with-deps chromium` |

   Storybook and its existing packages move from 11.0.2 to 11.0.5 to match the addons. The same runner can take screenshots (`toMatchScreenshot`), so m5-visual would need no further dependency for its local runs; its baselines and any hosted service are a later decision. The existing `node --test` suite stays as it is for the CLI.

2. **Each spec's accessibility contract becomes a generated story with a play function.** `ds generate` writes an `Accessibility` story per component. Its play function checks the spec's rules on the rendered component, and Storybook's Interactions panel shows each step passing, so the results are visible in Storybook as the brief asks:

   | Spec rule | Generated check |
   | --- | --- |
   | `role` and `name` | The element has the role, and its accessible name is the name prop's example (`Save`) |
   | A loading label | While loading, the name is the loading label's example (`Saving`) |
   | `keyboard`: Enter and Space fire press | Focus it, press each key, and the press handler is called once per key |
   | `blocked-by`: disabled, loading | Press and click while each blocking state is on, and the handler is never called |
   | `focus.tab-stop` | Tab reaches it |
   | `focus.disabled: skipped` | Tab passes over it while disabled |
   | `states`: announced by an attribute | With the state on, the accessibility tree reports it (a native `disabled` and `aria-disabled` both count as disabled), and with it off, it does not |

   A component with no interactive behavior, such as Icon, gets the checks that apply to it: an Icon with no label is hidden from assistive technology, and one with a label is an image with that name.

3. **axe runs on every story and fails the build on any violation**, with WCAG 2.2 A and AA rules and the page-level rules off (landmarks, a main region, a page heading), as Primer and GOV.UK do for isolated components. Because the Combinations story renders every variant and size in every state, one run covers every generated state. Contrast is still checked by axe on the rendered result, beside the build's token check; disabled controls stay exempt, as WCAG allows. A known failure is marked `todo` in its spec's story rather than switched off globally, so it stays visible.

4. **Each component is tested in every brand and theme, and once right to left.** The generated tests run Combinations and Accessibility under brand A and B in light and dark, at the default density, and once more right to left. That catches a rendered color that only fails in one mode (an icon that does not inherit its foreground) and a keyboard rule that breaks when direction flips. Density changes size, not color or behavior, so it is not repeated.

5. **CI runs the tests on every pull request**, as a step after the generated-output checks, and a new `test-a11y` stage in `pipeline.yaml` shows it in the pipeline diagram. `npm run test-storybook` runs it locally.

## What this does not cover

Automated tests find about half of real accessibility issues at best. Screen reader testing by hand (VoiceOver, NVDA), which React Spectrum, Carbon, and GOV.UK all do, stays outside this task; m5-agents adds an accessibility checker subagent that can walk the manual checklist with a person.

## If you approve

An ADR records these decisions, the brief's quality section cites it, and m5-a11y-tests builds them: the dependencies, the generated Accessibility stories, the axe configuration, the per-mode runs, and the CI step. If you would rather not add Playwright and Vitest, a smaller option is axe-core alone in a story's play function, run by hand in Storybook; it would show results but not gate pull requests.

## Sources

- Nathan Curtis, [Component Specifications](https://nathanacurtis.substack.com/p/component-specifications-1492ca4c94c)
- Brad Frost, [A Design System Governance Process](https://bradfrost.com/blog/post/a-design-system-governance-process/) and [AI and Design Systems](https://bradfrost.com/blog/post/ai-and-design-systems/)
- TJ Pitre, [Anatomy of an AI-Ready Design System](https://southleft.substack.com/p/anatomy-of-an-ai-ready-design-system) and [ds-contracts-poc](https://github.com/southleft/ds-contracts-poc)
- Storybook, [Vitest addon](https://storybook.js.org/docs/writing-tests/integrations/vitest-addon), [accessibility testing](https://storybook.js.org/docs/writing-tests/accessibility-testing), and [test runner](https://storybook.js.org/docs/writing-tests/integrations/test-runner)
- React Aria, [testing](https://react-aria.adobe.com/testing) and [quality](https://react-aria.adobe.com/quality); Primer, [testing guide](https://github.com/primer/react/blob/main/contributor-docs/testing.md); Carbon, [accessibility guide](https://github.com/carbon-design-system/carbon/blob/main/docs/guides/accessibility.md)
- Deque, [automated testing coverage](https://www.deque.com/automated-accessibility-testing-coverage/); GOV.UK, [what we found when we tested tools](https://accessibility.blog.gov.uk/2017/02/24/what-we-found-when-we-tested-tools-on-the-worlds-least-accessible-webpage/)
- Vitest, [visual regression testing](https://vitest.dev/guide/browser/visual-regression-testing)
