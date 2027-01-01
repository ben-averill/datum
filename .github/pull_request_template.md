<!-- How changes get in, and what the review covers: CONTRIBUTING.md. -->

## What changed

<!-- The change in a few lines. Link the files that matter. -->

## Why

<!-- The reason, and the ADR if this records or follows a decision. -->

## Milestone

<!-- Milestone and task ids from progress.yaml, for example M1, m1-cli. -->

## Screenshots or visual diffs

<!-- Required for UI changes. Write "None" otherwise. -->

## Checklist

- [ ] `progress.yaml` updated (task statuses, `next`), a session added to `logs/sessions/<milestone>.yaml`, then `npm run progress`
- [ ] `npm run validate`, `npm run typecheck`, and `npm test` pass
- [ ] No hand edits to generated files
- [ ] New dependencies approved by the owner, and significant decisions recorded as ADRs
- [ ] A spec or React template change carries the spec-reviewer and accessibility-checker verdicts
