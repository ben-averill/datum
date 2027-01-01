---
description: Write the end-of-session handoff into progress.yaml and logs/sessions/, and regenerate PROGRESS.md
---

Write the session handoff, following "Ending a session" in AGENTS.md.

1. Run `git status --short` and `git diff --stat` to list every file this session changed. The handoff covers all of them.
2. Check the brief: if this session made or changed a decision that `docs/product-brief.md` contradicts or leaves out, update the brief now (see "Keep the brief current" in AGENTS.md).
3. In `progress.yaml`, update each task you worked on. A done task gets `completed: <today>` and `by: claude-code`. A task you started but did not finish stays `in_progress`, with `notes` saying where it stands.
4. Set `next` to the single task the next session should pick up. If the milestone is complete, set the milestone `status: done` with a `summary`, and point `next` at the owner review task.
5. Append one entry to `logs/sessions/<milestone>.yaml` (create the file for a milestone's first session, with a `sessions:` list): `date`, `by: claude-code`, `tasks` (ids touched), `summary` (one paragraph: what changed, why, what is next, anything left broken), and `files` (paths or folders).
6. Run `npm run ds -- log import`, which adds this session to the authoring log in `logs/authoring/`. Nothing else writes it, so do this before the commit, and commit the files it changes.
7. Run `npm run progress`, then `npm run validate`. The handoff is done when both pass with no errors.
8. Reply with the summary paragraph and the `next` task.
