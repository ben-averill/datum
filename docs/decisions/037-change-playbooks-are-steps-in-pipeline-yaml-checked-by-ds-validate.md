# ADR 037: Change playbooks are steps in pipeline.yaml, checked by ds validate and shown on the Pipeline page and in packages/docs/playbooks.md

- Date: 2026-12-28
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-29, by Ben Averill, at the milestone 7 review)

## Context

The brief asks for each change type to have "a documented playbook, a matching CLI path, and a scenario in the interactive diagram". After ADRs 034 to 036:
- the scenarios existed: the eight change types in `pipeline.yaml`, each shown on Architecture / Pipeline with the stages it reaches, the commands, the files, and the components;
- the CLI paths mostly existed: `ds sync` runs what a changed path needs, after each save, each agent edit, and as the pre-commit check;
- the steps did not exist in one place. They were spread over `AGENTS.md`, `tokens/AGENTS.md`, and `specs/AGENTS.md`. Both nested files ended with "run validate, then build, then progress" steps that `ds sync` now does on its own, and `tokens/AGENTS.md` still expected Input to join Button in milestone 3.

The owner approved the proposal in `docs/proposals/m7-playbooks.md` with its three decisions as written.

## Decision

1. **Steps as data.**
   - Each scenario in `pipeline.yaml` carries `steps`. Each step has:
     - `do`, what to do;
     - `run`, a command (optional);
     - `note`, when or why (optional);
     - `needs`, a task the step waits for (optional).
   - `schema/pipeline.schema.json` defines a step.
   - `ds validate` checks each step:
     - a `run` must be `npm run <script>` for a script in `package.json`, `npm test`, or `npm install`;
     - for `npm run ds -- …`, the `ds` command must be one `ds help` lists;
     - a step's `needs` must be a task that exists and is not done, as a scenario's `needs` must.
   - `ds help`'s text moved to `cli/src/lib/commands.ts` so the CLI and the check read one list.
2. **Two views of the same steps.**
   - **Architecture / Pipeline:** shows a scenario's steps, numbered, under its description. A step that waits for a task names it.
   - **`packages/docs/playbooks.md`:** `ds generate` writes all the playbooks as Markdown for agents (`generators/docs/playbooks.ts`), committed like the component docs.
   - **New pipeline edge:** `src-pipeline → generate-docs`, so an edit to `pipeline.yaml` regenerates the file.
3. **One home for the steps.**
   - `AGENTS.md`'s start-of-session list points to `playbooks.md`.
   - The "After an edit" sections in `tokens/AGENTS.md` and `specs/AGENTS.md` link to their playbooks. The rules, and the list of what validation checks, stay where they were.
4. **No `ds new component` yet.** The add-component playbook writes out the steps:
   - copy the closest spec;
   - write the React and Figma templates;
   - generate and test;
   - run the reviewers.

   A scaffold comes back as a task if the Dogfooding phase adds components often enough to need one.

## Alternatives considered

- **Hand-written Markdown, one file per change type, in `docs/`.** Quicker to write, but nothing would notice when a command is renamed or a task is finished. The old "After an edit" sections had already drifted this way.
- **Keeping the nested "After an edit" steps beside the playbooks.** Two copies of the same steps, and the nested ones were the stale ones.
- **Building `ds new component` now.** It would only save copying a spec: each component still needs hand-written React and Figma templates. With two components, nothing shows yet which defaults a scaffold should pick.
- **Checking a step's `run` by running it.** That is too slow for `ds validate`, and some commands need Figma or a browser. Checking the script name and the `ds` command catches what goes stale in practice: a renamed or removed command.

## Consequences

- **Validation catches stale playbooks:** a renamed npm script, a removed `ds` command, or a finished task fails `ds validate`, naming the scenario and step.
- **New tasks must update the steps:** m7-deprecation and m7-versioning will fail validation until they update the steps that wait for them, which is the reminder they need.
- **Generated docs track `pipeline.yaml`:** `packages/docs/` now changes when `pipeline.yaml`'s scenarios do, and `ds generate --check` covers it.
- **m7-manifest** can list `playbooks.md` in `llms.txt`.
- **Test fixtures:** they now copy `package.json`, which the step check reads.

## Links

- Proposal: `docs/proposals/m7-playbooks.md`
- ADR 034 (`ds sync` and the automatic runs), ADR 035 (the scenarios and the diagram), ADR 036 (the components a change reaches), ADR 027 (the reviewers the playbooks call for)
- Brief: Change Lifecycle Playbooks
- Files: `pipeline.yaml`, `schema/pipeline.schema.json`, `cli/src/lib/commands.ts`, `cli/src/stages/validate-project.ts`, `generators/docs/playbooks.ts`, `storybook/blocks/pipeline.tsx`, `packages/docs/playbooks.md`
