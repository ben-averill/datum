# ADR 045: Sessions live in one file per milestone, and the authoring log is written at handoff

- Date: 2026-12-31
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-31, by Ben Averill, approving decision 4 of docs/proposals/m8-first-exploration-round.md as written)

## Context

Every session ends with a handoff (ADR 003): `progress.yaml` gets task statuses, `next`, and a `sessions` entry. The authoring log records how each task was built, and the Stop hook wrote it after every turn (ADR 028).

- By milestone 8, 70% of `progress.yaml`'s 2,284 lines were past sessions. `PROGRESS.md` repeated all of them, at 150 KB, and agents are told to read it first.
- The Stop hook wrote the log after the last commit of a branch too, so the working tree was never clean, and switching branches failed on it.

## Decision

- **Sessions live in `logs/sessions/<milestone>.yaml`,** oldest first. The file's name is the milestone, so an entry does not repeat it. `progress.yaml` holds only the plan: phases, milestones, tasks, blockers, `current`, and `next`. `schema/sessions.schema.json` describes the files, and `ds validate` checks them, their dates, their task ids, and that each is named for a milestone.
- **`PROGRESS.md` shows the newest five sessions.** Storybook's Project Status page still shows every one.
- **A logged session is what proves a handoff.** The Stop hook and `ds validate --base` (run in CI) now look for a change in `logs/sessions/`, not in `progress.yaml`, whose statuses can change without a handoff note.
- **The handoff imports the authoring log.** `/handoff` runs `ds log import` before the commit, and the Stop hook writes nothing. The logs stay committed, as ADR 028 decided.

## Alternatives considered

- **Keep sessions in `progress.yaml` and only shorten `PROGRESS.md`.** The source would keep growing, and every agent that edits the plan reads or searches past it.
- **One file per session.** It avoids merge conflicts between branches, but work runs one pull request at a time, and over a hundred small files are harder to read in order.
- **Keep the milestone on each entry.** It would repeat the file's name, and the two could disagree.
- **Gitignore the authoring log.** The owner chose to commit it (ADR 028), so Storybook can show it anywhere.

## Consequences

- An agent reads the plan and recent history in a fraction of the space, and a commit made after the handoff leaves the tree clean.
- Whatever an agent does after the import, including the handoff's own checks and the commit, reaches the log at the next handoff, perhaps in another pull request. If Claude Code deletes the transcript first (after 30 days by default), those events are lost.
- A handoff that skips the import is not caught by a check, since a machine without Claude Code transcripts has nothing to import.
- The first session of a milestone creates its file.

## Links

- [Proposal: the first exploration round](../proposals/m8-first-exploration-round.md)
- [ADR 003: repo structure](003-repo-structure.md) and [ADR 028: the authoring log](028-the-authoring-log-is-read-from-agent-transcripts.md), which this amends
- `cli/src/stages/validate-project.ts`, `cli/src/commands/hook.ts`, `cli/src/lib/changes.ts`, `.claude/commands/handoff.md`
