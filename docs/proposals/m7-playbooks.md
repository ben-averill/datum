# Proposal: change lifecycle playbooks

- Date: 2026-12-28
- Status: Accepted (2026-12-28, by Ben Averill, all three decisions as written). Built in m7-playbooks; ADR 037.
- Covers: where each change type's playbook is written, how it stays true to what the tools do, where people and agents read it, and whether `ds new component` is built now

The brief asks for this: "Each change type has a documented playbook, a matching CLI path, and a scenario in the interactive diagram." It lists eight change types, each with what happens and its version bump.

## What exists today

- **Scenarios: done.**
  - The eight change types are in `pipeline.yaml` under `scenarios` (ADR 035).
  - For each one, Architecture / Pipeline shows the stages it reaches, the commands that run locally and in CI, the files that change, the components it changes (ADR 036), and the version bump.
  - Each scenario names the unbuilt tasks it waits for (`needs`).
- **CLI paths: mostly done, by `ds sync`.**
  - Editing a token, editing a spec, and changing the pipeline need no command of their own: `ds sync` runs what a changed path needs. It runs on each save in `npm run dev`, after each agent edit, and as the pre-commit check (ADR 034).
  - Deprecate, rename, and remove wait for m7-deprecation, and version bumps for m7-versioning.
  - Adding a component has no CLI path: the brief names `ds new component`, which no task builds (ADR 035 noted this).
- **Documented steps: missing, and scattered.**
  - What a person or agent does, in order, is spread over `AGENTS.md`, `tokens/AGENTS.md`, and `specs/AGENTS.md`.
  - Some of it is stale:
    - both nested files end with "After an edit" steps (run validate, then build, then progress) that `ds sync` now does on its own;
    - `tokens/AGENTS.md` says `control` "is provisional until Input joins Button in M3", and milestone 3 ended without Input.
  - The scenario descriptions are one line from the brief's table, and two of them describe tools that do not exist yet as if they did (`ds new`, the manifest).

## What others do

- **Changesets** keeps each change's release note as a small file beside the code, and its CLI writes and consumes it. The steps live in the tool's docs, not in each repo.
- **GOV.UK Design System** publishes its contribution steps (propose, review, build, publish) as one page per stage, written by hand, with the criteria a component must meet at each.
- **Nx** generates its docs for each generator from the generator's schema, so an option the code drops cannot stay documented.

Datum already keeps its scenarios as data next to the stages they reach. Writing the steps there too follows the Nx approach: the page and the docs are views of one definition.

## Proposal

### 1. Each scenario gains its steps, in `pipeline.yaml`

Each step is what to do, an optional command, and an optional task it waits for:

```yaml
- id: edit-token
  title: Edit a token value
  steps:
    - do: Edit the token in tokens/, following tokens/AGENTS.md.
    - do: Save. ds sync rebuilds the tokens, regenerates what reads them, and refreshes the Architecture pages.
      run: npm run sync
      note: Automatic in npm run dev and after an agent edit; run it yourself after a shell edit.
    - do: Check what the change reaches on Architecture / Dependencies.
    - do: Update the Figma variables with the Datum file open and the Desktop Bridge plugin running.
      run: npm run sync
    - do: Commit the source with its outputs; the pre-commit check names anything stale.
    - do: Open a pull request. CI runs the accessibility and visual tests; accept an intended visual change with the update screenshots label.
```

- **Checks:** `ds validate` checks each `run` names an npm script in `package.json` or a `ds` command the CLI has. It also checks each `needs` names a task that is not done, as scenarios already do. A renamed command then fails validation instead of leaving a playbook wrong.
- **The descriptions are corrected:** they say what happens today, and name what is still to come by task.

### 2. People and agents read the same steps in two places

- **Architecture / Pipeline:** the scenario panel shows its steps, numbered, beside the stages they reach. A step waiting for a task shows that task.
- **`packages/docs/playbooks.md`:** `ds generate` writes all eight playbooks as Markdown for agents, and later for `llms.txt` (m7-manifest). It is committed like the component docs.
- **AGENTS.md** links to it, and each nested AGENTS.md replaces its "After an edit" section with a link to its playbook. The rules stay where they are; the steps live in one place. The stale `control` line is corrected in the same change.

### 3. `ds new component` waits until a component is actually being added

Adding a component today means:
- copying the closest spec;
- writing its React and Figma templates by hand (`generators/react/<name>.ts`, `generators/figma/<name>.ts`);
- running the two reviewers.

A scaffold would save the first step only, and only once a second interactive component is being built. The add-component playbook writes these steps down, with no command. If the Dogfooding phase adds components often enough that copying a spec hurts, `ds new` comes back as a task then.

## Decisions for the owner

1. **Steps as data in `pipeline.yaml`, checked by `ds validate` and shown in two places** (1, 2). The alternative is eight hand-written Markdown files in `docs/`: quicker to write, but nothing notices when a command changes.
2. **Replace the nested AGENTS.md "After an edit" sections with links to the playbooks** (2). The alternative keeps both, and they drift as `ds sync` changes.
3. **Leave `ds new component` out for now** (3). The alternative builds it in this task: it writes a draft spec that passes `ds validate`, from a name and a category, and prints the remaining steps.

## If you approve

- **Schema and validation:** `pipeline.schema.json` gains `steps`; `ds validate` checks commands and tasks.
- **Generation:** `ds generate` writes `packages/docs/playbooks.md`, with a snapshot test.
- **Pages:** the Pipeline page's scenario panel lists the steps.
- **Agent docs:** AGENTS.md, `tokens/AGENTS.md`, and `specs/AGENTS.md` link to the playbooks.
- **Brief:** the brief says where the playbooks live.
- **ADR:** an ADR records the decisions. m7-playbooks is then done, and m7-manifest is next.

## Sources

- Changesets: https://github.com/changesets/changesets
- GOV.UK Design System, contributing: https://design-system.service.gov.uk/community/contribution-criteria/
- Nx (generator reference pages built from each generator's schema): https://nx.dev
