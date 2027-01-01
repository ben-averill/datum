# ADR 028: The authoring log is read from agent transcripts

- Date: 2026-12-12
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-12, by Ben Averill, approving docs/proposals/m6-analysis-and-authoring-log.md as written, with the logs committed). Amended by [ADR 045](045-sessions-in-one-file-per-milestone-and-the-authoring-log-written-at-handoff.md): the handoff imports the log, not the Stop hook

## Context

The brief's Agents section asks for an agent activity log, and its Progress Visibility section says agent work is never invisible. Until now that log was the `sessions` list in `progress.yaml`: what a session did, not how. At the milestone 5 review the owner asked for an authoring log like Nathan Curtis's session timelines: what the agent read while building a component, by category, and each write, correction, failure, and pass over time.

Facts that shaped it:

- Claude Code already writes every session to a transcript, JSON Lines in `~/.claude/projects/<repository path>/`. Each entry has its time and the git branch it ran on; each tool call has its input, and its result says whether it failed.
- Datum's branches name their task (`m5/lint` is m5-lint), per AGENTS.md.
- The Stop hook already runs at the end of every turn, and Claude Code passes it the transcript's path.
- Claude Code deletes local transcripts after 30 days by default. The one on the owner's machine covers every task from m2-oklch (2026-12-06); milestone 1 and the spike are already gone.
- A prototype over milestone 5 found that most reads and writes go through the shell (`cat`, `sed -n`, `grep`, heredocs, `sed -i`), not the Read and Write tools, and that the reading before a task often happens before its branch exists.

## Decision

- **`ds log import [transcript...]`** reads transcripts into `logs/authoring/<branch>.json`, one committed file per task branch (`m5/lint` becomes `m5-lint.json`). With no transcript named, it reads every transcript Claude Code keeps for this repository. It merges into what is stored, so re-importing changes nothing, and it writes in a stable form, so an import that finds nothing new leaves every file as it was.
- **The Stop hook imports the current session** before its handoff check, and never fails on it. `logs/authoring/` is not work for that check (`cli/src/lib/changes.ts`), since the hook itself writes it.
- **Recorded, per event:** the time, the kind (read, write, check, review, agent, figma, owner), the category, the repository-relative path, the check's name, and whether it passed. **Never recorded:** prompts, replies, file contents, command text, a subagent's own tool calls, or any path outside the repository, which keeps only its category. A test checks this against a fixture transcript.
- **Categories** follow Curtis's, in Datum's folders: rules and skills (`AGENTS.md` files, `.claude/`, `templates/`), references (`docs/`), progress and pipeline (`progress.yaml`, `PROGRESS.md`, `pipeline.yaml`, `logs/`), schemas, tokens and icons (`tokens/`, `icons/`, and their packages), specs (`specs/`, `packages/specs/`), code (everything else in the repository), web, and outside the repository.
- **Shell commands are read for paths:** the arguments of `cat`, `sed`, `grep`, `ls`, and similar are reads; redirects, `sed -i`, `tee`, and inline scripts that open a file for writing are writes; `npm run` and `ds` checks, `npm test`, `npx tsc`, and `gh run` are checks. A check fails when its exit code says so or when its output reports a failure, since a pipe to `tail` hides the exit code. When one result covers a chain of checks, a failure is the last one's.
- **A task starts at the owner's message that starts it:** within one owner turn, reading before the first move to a new task branch belongs to that branch when nothing was written or checked first. Events on `main` or a detached head go to the turn's task branch, or are left out.
- **Measures** come from the stored events, in the `generate-authoring` stage that `ds progress` runs: active time (gaps over ten minutes dropped as waits on the owner), time to first write, reads before the first write, repeated reads, writes, corrections (a write to a file already written in the task, after a check failed), checks and failed checks, reviews, and owner messages.
- **Agents / Authoring log** in Storybook shows a milestone's tasks in a table and as timelines: a lane per category of read, then writes, checks, reviews and agents, and the owner. Lanes carry meaning; color only repeats it, and a check's result also shows as a tick or a cross. Each mark names what it was on hover.
- **Backfill:** milestones 2 to 5 were imported from the local transcript in this change.

## Alternatives considered

- **A PostToolUse hook appending each event as it happens.** It sees the same inputs and results, but runs on every tool call, cannot see the owner's messages or a branch change in the same terms, and would have recorded nothing from milestones 2 to 5. The transcript already holds everything, with times.
- **Counting only the Read, Write, and Edit tools.** The prototype found this misses about three quarters of the reads and writes, which go through the shell.
- **Keeping the logs local and gitignored.** The owner chose to commit them, so Storybook shows them anywhere and the case study can cite them. They hold paths and times only, and become public at launch.
- **Segmenting by branch alone.** Reading before `git checkout` would count against the previous task, and m5-a11y-tests would show no reading before its first write.
- **Recording subagents' own tool calls.** Their transcripts are separate files. A review shows as one event for now; their reads can become lanes later.

## Consequences

- How each task was built is visible and comparable: where time went before the first write, which tasks re-read the same files, where checks failed and were corrected.
- The log covers Claude Code sessions only. Another agent's work shows in `progress.yaml` but not here until it has a reader.
- The classifier reads shell commands by pattern, so it can miss an unusual read or write; the counts are a good estimate, not an audit.
- Every pull request carries the log files the Stop hook updated for its branch. A transcript imported on another machine adds to the same files.
- Follow-up: subagent lanes from their transcripts; the analysis pages (m7-analysis) can link a component to the tasks that changed it.

## Industry practice

- **Nathan Curtis** watched session transcripts by hand for file reads, tokens spent, and repeated reads, and staged his agent's reads into packs as a result; his LinkedIn timelines plot reads by category against writes, corrections, failures, and passes. His harness article describes no capture tool, so the format here is Datum's own.
- **Agent observability tools** (LangSmith, Langfuse, and OpenTelemetry's generative AI conventions) record each tool call as a span with timing for debugging one run. Datum's log differs in purpose: it is committed beside the work and grouped by task, so a design system's build history can be read like its git history.
- **Claude Code** itself keeps the transcript and offers hooks with the transcript's path, which is the documented way to build on it.

## Links

- [Proposal: analysis pages and an authoring log](../proposals/m6-analysis-and-authoring-log.md)
- [Product brief](../product-brief.md): Storybook as Home Base (Agents), Progress Visibility
- [ADR 024: generator snapshots](024-every-generator-stage-is-snapshotted-from-one-frozen-sample-project.md), [ADR 027: review subagents](027-two-read-only-subagents-review-what-validation-cannot-judge.md)
- `cli/src/lib/authoring.ts`, `cli/src/commands/log.ts`, `cli/src/commands/hook.ts`, `cli/src/stages/generate-authoring.ts`, `storybook/blocks/authoring.tsx`, `logs/authoring/`
- [Nathan Curtis, A Spec-first Component Authoring Harness](https://nathanacurtis.substack.com/p/a-spec-first-component-authoring), [Claude Code hooks](https://code.claude.com/docs/en/hooks), [Claude Code settings](https://code.claude.com/docs/en/settings)
