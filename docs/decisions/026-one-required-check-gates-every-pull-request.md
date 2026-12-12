# ADR 026: One required check gates every pull request, and ds validate keeps every job behind it

- Date: 2026-12-11
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Proposed (for the owner at the milestone 5 review; it carries out the brief's "full CI gating every pull request" and changes no repository setting)

## Context

The brief's milestone 5 asks for "full CI gating every pull request", and its Human Review Gate says branch protection on main "requires a pull request and all CI checks passing" (ADR 003). The human gate is the merge, which only the owner performs.

What was true when the task started:

- **One of the two CI jobs was required.** Branch protection on main required the `checks` job (strict, so the branch must be up to date with main). The `storybook-tests` job, which runs every story's accessibility, contract, and visual tests (ADRs 022 and 023), was not required: a pull request that broke a screenshot or an axe rule could still be merged.
- **The first failing step hid the rest.** `checks` ran validation, the drift checks, the Swift typecheck, the TypeScript typecheck, the tests, and the Storybook build in one job, and stopped at the first failure. A pull request with a stale PROGRESS.md showed nothing about its tests.
- **Nothing tied CI to the pipeline.** A new job had to be added to branch protection by hand, in the repository's settings, which only the owner can change. A new pipeline stage could land with no CI step, and `ds validate` already checks `pipeline.yaml` against `cli/src/stages/`, but not against CI.
- **GitHub counts a skipped job as passing.** "A job that is skipped will report its status as "Success"", and required checks may be "successful, skipped, or neutral" (GitHub, About status checks; About protected branches). A job that `needs` a failed job is skipped. A required job that sits downstream of a failure therefore passes.
- **Required checks are matched by name.** GitHub warns that the same job name in two workflows makes the result ambiguous.
- Runs take about 75 seconds for `checks` and 50 for `storybook-tests`, side by side.

## Decision

1. **One required check, `checks`, gates every pull request.** It is the last job in `.github/workflows/ci.yml`. It `needs` every other job, runs with `if: always()`, and its one step reads `toJSON(needs)`, lists each job's result, and fails unless every result is `success`. A failed, cancelled, skipped, or timed-out job fails the gate. Branch protection keeps requiring `checks` by that name, so no repository setting changes, and a job added later is gated once it is in the `needs` list.
2. **`always()`, not `!cancelled()`, on the gate.** GitHub recommends `!cancelled()` for steps that should run after a failure, but a gate skipped on a cancelled run reports as passing. With `always()` it runs and fails instead.
3. **The old `checks` job is now `verify`.** After `npm ci`, each check step runs with `if: !cancelled() && steps.install.outcome == 'success'`, so one run reports every failing check, not only the first. `storybook-tests` is unchanged, and is now required through the gate. Every job has a `timeout-minutes` (20, and 5 for the gate), below GitHub's six-hour default.
4. **`ds validate` holds the workflow to this shape** (`cli/src/lib/ci.ts`, run by the validate-project stage). It fails, with file, line, field, expected, and fix, when:
   - `ci.yml` is missing or does not run on `pull_request`;
   - there is no `checks` job, it lacks `always()`, it does not need every other job, or no step reads the jobs' results;
   - an implemented `ds` stage in `pipeline.yaml` has no step: a validator needs its command (`npm run validate` counts as `ds validate`), and a generator needs its command with `--check`, so drift fails;
   - another workflow has a job named `checks`.

   So a new job or stage cannot land outside the gate, and `npm run validate` catches it locally, before CI runs.

## Alternatives considered

- **Add `storybook-tests` to branch protection as a second required check.** It closes today's gap with one settings change, but every new job is another settings change only the owner can make, and nothing in the repository fails when one is forgotten. Renaming a required job leaves pull requests waiting forever for a check that never reports.
- **The `re-actors/alls-green` action.** It is the same pattern (one job with `if: always()` that needs the others, passed `toJSON(needs)`), and its README names the same danger: a skipped job is read as success. It adds a third-party action for what four lines of `jq`, preinstalled on the runner, already do, and it would need the owner's approval.
- **Merge everything into one job.** One required check with no gate job, but the Playwright container that `storybook-tests` needs for identical screenshots (ADR 023) is not where Swift and the other checks run, and a single job would run the two halves one after the other.
- **Split `verify` into a job per check.** Each failure would show as its own red job, but each job repeats checkout and `npm ci` (about 15 seconds) for checks that take one to twenty seconds. Running every step after a failure gives the same full report in one job.
- **Make `ds validate` read the branch protection setting through the GitHub API.** It would catch a setting changed by hand, but it needs a token and the network, and ADR 003 already makes the setting the owner's. Requiring one stable name keeps the setting fixed, and the repository checks everything behind it.

## Consequences

- **Easier:**
  - A pull request that fails an accessibility, contract, or visual test cannot be merged.
  - One run lists every failing check in `verify`, so an agent fixes them in one pass.
  - Adding a job or a stage needs no settings change; `ds validate` names what is missing.
- **Harder:**
  - The gate is one more job, about 5 seconds, on every run.
  - A job skipped on purpose (an `if:` on a job) fails the gate. Such a job needs its condition on its steps, or the gate's rule widened in an ADR.
  - The CI workflow file is now held to a shape by `ds validate`; renaming `checks` means changing `cli/src/lib/ci.ts` and the branch protection setting together.
- **Follow-up:**
  - GitHub does not start workflows for a push made with a workflow's own token. If the Update screenshots commit is a pull request's head and has no `checks` result, the gate holds the merge until checks run on that commit: it blocks rather than lets through. Starting CI from that workflow is a possible later fix.
  - Milestone 6: when `figma-sync` is implemented, this check asks for its CI step. A stage that needs Figma open cannot run in CI, so that stage will need a `--check` that works offline, or a recorded exception in its ADR.

## Industry practice

- GitHub documents that a skipped job reports success and that required checks accept skipped results, which is why the gate must not be skippable.
- `re-actors/alls-green` packages this exact gate: one job, `if: always()`, `needs` on every other job, and only that job required in branch protection.
- GitHub's own guidance prefers `!cancelled()` over `always()` for steps that must survive a failure; the gate is the exception the docs do not cover, because its skip would read as a pass.

## Links

- [Product brief](../product-brief.md): Human Review Gate, milestone 5 (Quality)
- [ADR 003: repo structure and review gate](003-repo-structure.md), [ADR 022: accessibility tests](022-every-story-is-an-accessibility-test-checked-against-its-spec.md), [ADR 023: visual regression](023-every-story-is-compared-with-a-linux-reference-image.md)
- `.github/workflows/ci.yml`, `cli/src/lib/ci.ts`, `cli/test/validate.test.ts`
- [GitHub: About status checks](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/about-status-checks), [GitHub: About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches), [GitHub: expressions](https://docs.github.com/en/actions/reference/workflows-and-actions/expressions), [re-actors/alls-green](https://github.com/re-actors/alls-green)
