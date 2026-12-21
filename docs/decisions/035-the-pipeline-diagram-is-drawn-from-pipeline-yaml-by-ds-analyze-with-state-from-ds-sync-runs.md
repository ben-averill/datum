# ADR 035: The pipeline diagram is drawn from pipeline.yaml by ds analyze, with state from ds sync's runs and scenarios through ds sync's own code

- Date: 2026-12-19
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-19, by Ben Averill, approving docs/proposals/m7-pipeline-diagram.md as written)

## Context

The brief asks for a living pipeline diagram:
- Storybook's Architecture section draws `pipeline.yaml` as an interactive flowchart, "for example with React Flow".
- Each stage is coloured by state: not started, in progress, working, or failing.
- A viewer picks a change type, and the diagram highlights the stages it reaches, the commands that run, the files that change, and the version bump.

The facts this decision works from:
- **The pipeline:** `pipeline.yaml` holds 40 stages and 58 edges.
- **Scenarios in code:** since ADR 034, `ds sync` works out from it which steps a changed path needs (`cli/src/lib/affected.ts`).
- **Approved drawing:** the analysis pages (m7-analysis) were approved as hand-written React and SVG, from a `ds analyze` stage writing the gitignored `storybook/.generated/analysis.json`.
- **No results kept:** no stage recorded a result anywhere.
- **The prototype:** laid out top to bottom, the real pipeline fits Storybook without pan or zoom. Left to right it was 2,144 px wide.

## Decision

1. **`ds analyze`** is a pipeline stage and a `ds sync` step, after `ds progress`.
   - It writes `storybook/.generated/analysis.json` (gitignored), holding:
     - each stage with the `ds sync` step that reports its state and the sources upstream of it;
     - the layout;
     - each change scenario;
     - the source files a viewer can pick.
   - `ds analyze --check`, run in CI, builds the data without writing it.
   - The layout (`cli/src/lib/layout.ts`) is deterministic:
     - layers from top to bottom by longest path, with each source moved down to sit just above its first reader;
     - barycenter sweeps to cut crossings;
     - titles wrapped to two lines.
2. **Drawing:** Architecture / Pipeline (`storybook/blocks/pipeline.tsx`) draws it as SVG on Datum tokens, with no new dependency.
   - Each stage is a keyboard button whose accessible name begins with its visible text. Selecting one shows its details.
   - Every stage is also listed as a table.
   - State is shown by an icon and a label as well as colour.
3. **State:**
   - Each `ds sync` run, but not a `--check` run, writes each step's result and time to `storybook/.generated/state.json` (gitignored). That covers runs from the agent hook and `npm run dev`. It also records the newest modification time under each source stage.
   - A stage's step is:
     - its own command's step;
     - for a validator, the first step among the generators it feeds;
     - for an output, the step that writes it.
   - From that step's last run a stage is working, failing, or stale (a source upstream changed since that run).
   - A planned stage is in progress when its milestone is `progress.yaml`'s current one, and not started otherwise.
   - A stage outside `ds sync` (the tests and Storybook's build), or one whose step never ran here, is "not checked here".
4. **Scenarios:**
   - The eight rows of the brief's change lifecycle playbook live in `pipeline.yaml` under `scenarios`, each with example paths, the version bump, and `needs`, the tasks that build tools it still lacks.
   - `changeReport` in `affected.ts`, the code `ds sync` runs, turns paths into:
     - the stages reached;
     - the local steps in order;
     - the CI stages;
     - the planned stages;
     - the outputs reached.
   - The page runs the same function in the browser on any source file the viewer picks.
   - `ds validate` fails when:
     - a scenario reaches no stage;
     - a scenario waits for an unknown task or a done one;
     - two scenarios share an id.
5. **Current milestone:** `ds validate` also fails when `next` is not a task in `progress.yaml`'s current milestone. The current pointer had stayed on m5 through milestones 6 and 7.

## Alternatives considered

- **React Flow with dagre or elkjs.** React Flow has no layout of its own, so this is two dependencies, for pan, zoom, and a minimap that 40 stages do not need. The SVG scales to a narrower column instead.
- **State from CI's latest run on main, read through `gh`.** It needs network access and a token whenever the page data is built, and it shows main rather than the branch being worked on.
- **Running each stage's check when the page data is built.** That would be several seconds on every save. `ds sync` already runs the steps, so recording them is free.
- **Scenarios hard-coded in the page or in `ds analyze`.** In `pipeline.yaml` they sit beside the stages they describe, are checked by its schema and `ds validate`, and a later task (m7-playbooks) can point at them.
- **Only the three scenarios that work end to end today.** The owner chose all eight, with the parts still missing named by task.

## Consequences

- **Easier:**
  - The diagram cannot drift from how the pipeline runs: the layout, the steps, and the scenarios all come from `pipeline.yaml` through the code `ds sync` runs.
  - A skipped Figma sync shows as stale Figma stages until the file catches up.
  - Each scenario says which unbuilt tasks it waits for, and `ds validate` makes the list shrink as they land.
- **Harder:**
  - State is per machine and starts empty on a fresh clone, until the first `ds sync`.
  - The layout is simple: some long edges cross other stages.
  - The listed files are the reached outputs' folders, not single files.
- **Follow-up:**
  - m7-analysis adds the Dependencies and Styling data to `ds analyze`, and the token and component blast radius to the scenarios.
  - m7-versioning replaces the playbook's version bump with a computed one.
  - `ds new` (the playbook's "add a component") has no task yet.

## Industry practice

- **Nx** draws a workspace's project graph and highlights what a change affects (`nx graph --affected`), from the same computation its `nx affected` runs. Datum's scenarios do the same with `affected.ts`.
- **GitHub Actions** draws each run's jobs as a graph with a status per job. Datum's state is per stage, from the last local run.
- **Dagster** colours assets by health and marks one stale when its inputs changed after its last run. Datum's stale state follows it.
- **React Flow** leaves layout to dagre or elkjs. Layered top-to-bottom layout with barycenter ordering is the Sugiyama method those libraries implement.

## Links

- Proposal: [docs/proposals/m7-pipeline-diagram.md](../proposals/m7-pipeline-diagram.md)
- ADR 034, `ds sync` and its steps: [034-ds-sync-runs-the-steps-a-change-affects-automatically.md](034-ds-sync-runs-the-steps-a-change-affects-automatically.md)
- The brief: Living Pipeline Diagram, Change Lifecycle Playbooks, Progress Visibility
- Files:
  - `cli/src/lib/layout.ts`, `cli/src/lib/affected.ts`, `cli/src/lib/analysis.ts`, `cli/src/lib/run-state.ts`;
  - `cli/src/stages/analyze.ts`;
  - `storybook/blocks/pipeline.tsx`, `storybook/pages/Architecture/Pipeline.mdx`;
  - `pipeline.yaml` (`scenarios`).
