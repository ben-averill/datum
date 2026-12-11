# Proposal: milestone 5, visual regression tests

- Date: 2026-12-11
- Status: Accepted (2026-12-11, by Ben Averill, as written). Recorded in ADR 023.
- Covers: how screenshots are taken and compared, where the reference images live and who makes them, how a change is reviewed, and what m5-visual builds

The brief asks for "automated accessibility checks and visual regression on every generated variant and state", and says that editing a token value should end with "visual regression flags diffs". Pull requests for UI changes should carry "screenshots or visual regression diffs". ADR 022 already runs every story as a test in Chromium, in five modes. That run renders every variant and state; nothing yet compares what it renders with what it rendered before.

No new npm dependency is needed: Vitest, already approved, has a screenshot assertion built in. The decisions are about where reference images come from and how they are reviewed. Two of them add something outside the repo (a pinned container image in CI, and a workflow that commits images), so they need your approval.

## What the people we follow say

- **Nathan Curtis** describes visual regression as a baseline of every visual test case (each variation, state, and content example), compared on every change. His team used BackstopJS. He later called Chromatic the emerging standard beside Percy and BackstopJS, and expects shared components to carry visual regression tests. (These come from search excerpts; Medium refused direct reads.)
- **Brad Frost** has no essay on it that I found. In a Storybook interview he says his team's quality checks use Storybook for accessibility, interaction, and visual regression.
- **TJ Pitre**: I found nothing of his on visual regression specifically.
- **What Datum adds:** Curtis's list of visual test cases already exists as data. The Combinations story is every variant in every state, generated from the spec, so the baseline grows with the specs without anyone listing cases by hand.

## What the field does

| System | Tool | Where reference images live | How they are updated |
| --- | --- | --- | --- |
| GitHub Primer | Playwright screenshots | Committed to git | A label on the pull request runs a workflow in the pinned Playwright container that commits new images to the branch |
| Microsoft Fluent UI | Own screenshots in CI | External storage | A CI job on main uploads new baselines |
| IBM Carbon | Chromatic (moved from Percy in 2026) | Chromatic | Approved in Chromatic; main and next accept automatically |
| GOV.UK Frontend | Percy | Percy | Approved in Percy; each component's fixtures mark which examples get a screenshot |
| MUI | Argos | Argos | Approved in Argos |
| Adobe React Spectrum | Chromatic, weekly only | Chromatic | Approved in Chromatic |

Most large systems pay for a hosted service. Primer is the clearest public example of the self-hosted route: reference images committed to git, made only in a pinned container.

**The platform problem.** A screenshot of the same page differs between Windows and Linux, mostly in how fonts are rasterized, and Datum's placeholder font stack starts with `system-ui` (Segoe UI on Windows, something else on Linux). Vitest names each reference image by platform (`-win32`, `-linux`). Its guide recommends making reference images only in CI or in a container, not on developer machines. Loosening the tolerance until Windows and Linux agree would also hide real changes.

## What I tried

I ran Vitest's `toMatchScreenshot` on every story, in all five modes, on this machine (prototype not committed):

- **It works without touching the stories.** A Vitest setup file screenshots each story's frame after its test. 30 images, 524 KB.
- **It is stable.** Three runs in a row matched, including the loading spinner (Playwright disables animations for screenshots).
- **It catches a token change in the right places.** Changing brand A's control radius from 6px to 4px failed every brand A Button story in every mode (9 tests) and nothing else: not brand B, not Icon.
- **The default comparator missed part of that change.** It ignores anti-aliased pixels, and a 2px corner change is almost all anti-aliased edge. Button's Default story passed until anti-aliased pixels were counted (`includeAA: true`). Counting them stayed stable across runs. In a pinned container the same pixels render every time, so counting them costs nothing.
- **Two settings are needed.** Storybook's Vitest plugin turns off file writes unless the config allows them (`api.allowWrite`), so reference images could not be saved at first. The images must also live under `storybook/`, the Vitest root, not beside the generated stories.

## Decisions needed from you

1. **Use Vitest's built-in screenshot assertion on every story**, in the same run and modes as the accessibility tests. No new dependency and no outside service.
   - A Vitest setup file screenshots each story's frame after its test.
   - The comparator counts anti-aliased pixels and allows no mismatched pixels, so a corner radius change fails.
   - Reference images live in `storybook/__screenshots__/<mode>/<story file>/<story>-chromium-linux.png`.
   - The config allows Vitest to write files. Its server listens only on this machine.
2. **Reference images are made only on Linux, in Microsoft's Playwright container pinned to the Playwright we use** (`mcr.microsoft.com/playwright:v1.66.0-noble`).
   - CI's Storybook test job runs inside that container. That makes rendering identical on every run and removes the step that installs Chromium.
   - On Windows, `npm run test-storybook` runs the accessibility checks and skips the screenshot comparison, because no Windows reference images exist. Anyone with Docker can run the same container locally for the full check.
   - This is Primer's approach and the one Vitest's guide recommends.
3. **New or changed reference images are made by a workflow and reviewed in the pull request.**
   - An "Update screenshots" workflow, started by hand on a branch (never main), runs the tests with `--update` in the container and commits the images to that branch. The pull request then shows each changed image in GitHub's image diff (side by side, swipe, or onion skin).
   - When CI fails on a screenshot, it uploads the actual and diff images as a run artifact and lists the failing stories in the job summary.
   - A commit pushed by a workflow does not start CI again on its own (GitHub's rule). After an update, I or you re-run the pull request's checks.
4. **Add compact density as a sixth mode.** The accessibility tests skip density because it changes size, not color or behavior, but size is exactly what visual regression should see. This adds brand A, light, compact, to both the screenshot and the accessibility runs.
5. **No hosted service for now.** Chromatic and Argos each give 5,000 free screenshots a month. That is about ten full runs once Datum has twenty components in six modes, and both send renders to a third party under an account and token. If reviewing images in GitHub gets painful, Argos is the smallest step: it plugs into the same Storybook Vitest run. That would come back to you as its own proposal.

## What this does not cover

- **Other browsers.** Chromium only, as for the accessibility tests. Firefox and WebKit would multiply the reference images.
- **Every density in every brand and theme.** One compact mode catches size changes; the brand and theme modes catch color.
- **Self-hosting a font.** The container makes `system-ui` deterministic. Choosing a real typeface is a later type decision.
- **Git LFS.** Reference images are small (the Combinations story, the largest, is about 50 KB). LFS can come later if the set grows large.

## If you approve

m5-visual builds:

- the setup file and Vitest config;
- the container job in CI, with the artifact upload on failure;
- the update workflow, and the first reference images made by it;
- a `test-visual` stage in `pipeline.yaml`;
- ADR 023, the brief's Storybook testing line citing it, and AGENTS.md.

## Sources

- Vitest visual regression guide, including platform naming and the CI-only and container recommendation: https://vitest.dev/guide/browser/visual-regression-testing
- Vitest `toMatchScreenshot` and comparator options: https://vitest.dev/api/browser/assertions
- Playwright Docker images: https://playwright.dev/docs/docker
- Playwright screenshot environments: https://playwright.dev/docs/test-snapshots
- Primer visual tests and update workflow: https://github.com/primer/react/blob/main/.github/workflows/vrt.yml, https://github.com/primer/react/blob/main/.github/workflows/update-snapshots.yml
- Fluent UI workflows: https://github.com/microsoft/fluentui/tree/master/.github/workflows
- Carbon CI and its move from Percy: https://github.com/carbon-design-system/carbon/blob/main/.github/workflows/ci.yml, https://github.com/carbon-design-system/carbon/issues/19810
- GOV.UK Frontend screenshots: https://github.com/alphagov/govuk-frontend/blob/main/.github/workflows/screenshots.yml
- MUI testing guide: https://github.com/mui/material-ui/blob/master/docs/data/material/guides/testing/testing.md
- React Spectrum weekly Chromatic: https://github.com/adobe/react-spectrum/blob/main/.github/workflows/weekly-chromatic.yml
- Chromatic pricing: https://www.chromatic.com/pricing
- Argos pricing and Storybook plugin: https://argos-ci.com/pricing, https://argos-ci.com/docs/reference/storybook
- GitHub image diffs: https://docs.github.com/en/repositories/working-with-files/using-files/working-with-non-code-files
- Nathan Curtis, Component Testing Plans: https://medium.com/eightshapes-llc/component-testing-plans-face830d7e44
- Nathan Curtis, Component Visual Test Cases: https://medium.com/eightshapes-llc/component-visual-test-cases-e501e2d21def
- Brad Frost interview: https://storybook.js.org/blog/why-most-design-systems-implode/
