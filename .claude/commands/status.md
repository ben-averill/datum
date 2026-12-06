---
description: Show where Datum stands; pass a date (YYYY-MM-DD) to see what changed since then
argument-hint: "[since date]"
---

Run `npm run ds -- status` from the repo root, adding `--since $ARGUMENTS` when a date was given.

Report the result in a few lines: phase, milestone progress, the next task, failing checks, and blockers. With a date, also list the completed tasks and sessions since then, and name which agent or person did each. End with the single recommended next task.
