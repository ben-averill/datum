# ADR 023: Every story is compared with a Linux reference image made in a pinned container

- Date: 2026-12-11
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-11, by Ben Averill, approving docs/proposals/m5-visual.md as written)

## Context

The brief asks for visual regression on every generated variant and state, so that editing a token value ends with diffs flagged, and pull requests for UI changes carry screenshots or diffs. ADR 022 already renders every story in Chromium in several modes; the Combinations story is every variant in every state.

The proposal (`docs/proposals/m5-visual.md`) found:

- **Most large systems pay for a hosted service:** Carbon and React Spectrum use Chromatic, GOV.UK uses Percy, MUI uses Argos.
- **Primer is the main public self-hosted example.** It commits reference images made only in a pinned Playwright container, and updates them with a workflow that commits to the pull request's branch.
- **The same page renders differently on Windows and Linux,** mostly in font rasterization. Datum's placeholder font stack starts with `system-ui`. Vitest names reference images by platform and recommends making them only in CI or a container.

A prototype on every story in five modes was stable across runs. It caught a 2px change to brand A's control radius in exactly the brand A Button stories, but only once anti-aliased pixels counted. The default comparator ignores them, and a small corner change is almost all anti-aliased edge.

## Decision

1. **Vitest's built-in `toMatchScreenshot` runs after every story's test**, in the same run as the accessibility tests. `storybook/visual.setup.ts` screenshots the story's frame after `document.fonts.ready`. The `pixelmatch` comparator counts anti-aliased pixels (`includeAA: true`) and allows no mismatched pixel. No new dependency.
2. **Reference images live in `storybook/__screenshots__/<mode>/<story file>/<story>-chromium-linux.png`,** inside the Vitest root (the stories live outside it). The config allows Vitest's file writes, which Storybook's Vitest plugin otherwise turns off; the server listens only on this machine.
3. **Reference images are made only on Linux, in `mcr.microsoft.com/playwright:v1.66.0-noble`,** pinned to the `playwright` package's version. CI's `storybook-tests` job runs the accessibility and visual tests in that container. `storybook/vitest.config.ts` loads the screenshot setup only on Linux, so on Windows `npm run test-storybook` runs the accessibility checks alone.
4. **The Update screenshots workflow remakes every reference image** in the same container, from scratch so stale images go, and commits them to the branch. The owner reviews them in the pull request's image diff. It starts by hand (`workflow_dispatch`, once the workflow is on main) or when a pull request gets the `update screenshots` label. The label is needed because GitHub dispatches only workflows already on the default branch, and a label runs the branch's own copy. It refuses main, and removes the label when done so adding it again runs another update. When CI fails on a screenshot, it uploads the actual and diff images as the `storybook-screenshots` artifact and lists the failing stories in the job summary.
5. **Compact density is a sixth mode**, for the screenshots and the accessibility checks alike: size is what visual regression must see. The modes come from the token axes: every brand in every theme at the default density, the defaults right to left, and the defaults at each other density.
6. **No hosted service.** Chromatic and Argos each give 5,000 free screenshots a month, about ten full runs once Datum has twenty components in six modes, and both send renders to a third party. Argos would be the smallest step if reviewing images in GitHub gets painful; that needs its own proposal.

## Alternatives considered

- **A hosted service (Chromatic, Percy, Argos).** A better review screen and local updates, but an account, a token, renders sent to a third party, and free tiers Datum would outgrow.
- **Reference images per platform, Windows ones made locally.** Two sets to keep in step, and a Windows set made on one machine is not reproducible.
- **A loose tolerance so Windows and Linux agree.** Font differences exceed any tolerance that would still catch a 2px radius change.
- **The default comparator, ignoring anti-aliased pixels.** It missed a corner radius change on a single button.
- **Only `workflow_dispatch` for updates.** It cannot run until the workflow is on main, and it cannot run from a pull request's own copy.

## Consequences

- A token, spec, template, or CSS change that moves a pixel fails CI with the actual and diff images. Accepting it is one label or one workflow run, and the change shows as image diffs in the pull request.
- A commit pushed by the update workflow does not start CI again on its own (GitHub's rule). Re-run the pull request's checks after an update.
- On Windows, only CI catches visual changes. Anyone with Docker can run the same container locally for the full check.
- The pull request's diff carries PNGs. The images are small (the largest, a Combinations story, is about 50 KB); Git LFS can come later if the set grows.
- The CI job no longer installs Chromium; the container has it.
- Follow-up: m5-ci makes `storybook-tests` a required check with the others.

## Links

- Proposal: `docs/proposals/m5-visual.md`
- ADRs: 021 (generated stories), 022 (every story as an accessibility test)
- Brief: milestone 5, Core Technical Commitments (Storybook testing)
- Files: `storybook/visual.setup.ts`, `storybook/vitest.config.ts`, `.github/workflows/ci.yml`, `.github/workflows/update-screenshots.yml`, `storybook/__screenshots__/`
