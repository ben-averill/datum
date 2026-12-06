---
description: Write the end-of-session handoff into progress.yaml and regenerate PROGRESS.md
---

Write the session handoff, following "Ending a session" in AGENTS.md.

1. Run `git status --short` and `git diff --stat` to list every file this session changed. The handoff covers all of them.
2. In `progress.yaml`, update each task you worked on. A done task gets `completed: <today>` and `by: claude-code`. A task you started but did not finish stays `in_progress`, with `notes` saying where it stands.
3. Set `next` to the single task the next session should pick up. If the milestone is complete, set the milestone `status: done` with a `summary`, and point `next` at the owner review task.
4. Append one `sessions` entry: `date`, `by: claude-code`, `milestone`, `tasks` (ids touched), `summary` (one paragraph: what changed, why, what is next, anything left broken), and `files` (paths or folders).
5. Run `npm run progress`, then `npm run validate`. The handoff is done when both pass with no errors.
6. Reply with the summary paragraph and the `next` task.
