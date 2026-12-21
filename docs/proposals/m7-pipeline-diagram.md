# Proposal: the living pipeline diagram

- Date: 2026-12-12
- Status: Accepted (2026-12-19, by Ben Averill, all three decisions as written). Built in m7-diagram; ADR 035.
- Covers: how Storybook draws `pipeline.yaml`, where each stage's state comes from, what a change scenario shows, the data behind it, and how it is built with the Dependencies and Styling pages (m7-analysis)

The brief asks for this:
- The Architecture section draws `pipeline.yaml` as an interactive flowchart, "for example with React Flow".
- Each stage is coloured by state: not started, in progress, working, or failing.
- A viewer picks a change type, and the diagram highlights the stages it affects, the commands that run, the files that change, and the version bump.

m7-analysis was approved with it: Dependencies and Styling pages, drawn in hand-written React and SVG. They come from a `ds analyze` stage that writes `storybook/.generated/analysis.json`. Pan and zoom, if they needed React Flow, were to come back to you as a separate question.

## What exists today

- **The definition.** `pipeline.yaml` holds 39 stages and 56 edges:
  - 7 sources, 6 validators, 13 generators, and 13 outputs;
  - 2 of them are planned (the manifest generator and its output);
  - each stage has a title, a description, a milestone, a command, and paths.
- **Scenarios already run in code.** Since ADR 034, `ds sync` takes changed paths and works out the steps they affect from `pipeline.yaml` (`cli/src/lib/affected.ts`). A scenario on the diagram can call that same function, so the picture and the CLI cannot disagree.
- **No stage records a result.** A step passes or fails in the terminal, in an agent's context, or in CI, and nothing keeps the outcome.

## Prototype

I laid out the real `pipeline.yaml` in layers, with a few sweeps to cut edge crossings, about 80 lines and no library:

| Direction | Size | Fit |
| --- | --- | --- |
| Left to right | 9 layers, 2,144 × 486 px | Needs scrolling |
| Top to bottom | 9 layers, at most 7 stages wide, 1,252 × 836 px | Fits Storybook's canvas without pan or zoom |

The prototype's scenario, "edit a token value", lights up 26 of the 39 stages. Most of them are not `ds sync` steps: they are Storybook's build and the accessibility and visual tests, which run in CI. That is a split worth showing.

## What others do

- **Nx** draws a workspace's project graph and highlights the projects a change affects (`nx graph --affected`). It has a matching CLI path (`nx affected -t build test`), so the graph and the run share one computation. That is the pairing Datum already has in `ds sync`.
- **GitHub Actions** draws each workflow run as a graph of jobs and their `needs`, with a status icon on each job, live while it runs. The state belongs to one run, not to the workflow in general.
- **Dagster** colours each asset in its graph by health, combining the last materialization, freshness, and checks. It shows an asset whose inputs changed since its last run as stale, apart from one that failed.
- **React Flow** draws the nodes and edges and adds pan, zoom, and a minimap, but it has no layout of its own. Its docs pair it with dagre or elkjs, so it would add two dependencies, not one.

## Proposal

### 1. Drawing: a layered layout computed by `ds`, drawn as SVG

- `ds analyze` lays the graph out top to bottom: longest-path layers, crossings reduced by barycenter sweeps. It writes each stage's position into `analysis.json`, so the page only draws. The layout is deterministic, so a diff to `pipeline.yaml` moves only what it touches.
- The page is hand-written React and SVG on Datum tokens, as approved for the analysis pages.
- **Shape and line style:** a stage's kind sets its shape and colour, and a planned stage has a dashed outline naming its milestone.
- **Interaction:** selecting a stage, by click or keyboard, opens a side panel with its description, command, paths, milestone, CI step, and last result. Its neighbours are highlighted.
- **Accessibility:**
  - each stage is a button in reading order;
  - the diagram has a text alternative: a table of stages with their inputs and outputs, the same data in rows;
  - state is never shown by colour alone: each state also has an icon and a label.

### 2. State overlay: from planned status and the last local run

| State | When |
| --- | --- |
| Not started | Planned, and its milestone is not the current one |
| In progress | Planned, and its milestone is the current one in `progress.yaml` |
| Working | Implemented, and the last run of its step passed |
| Failing | Implemented, and the last run of its step failed |
| Not checked here | Implemented, and no local run is recorded (the tests and Storybook's build, which run in CI) |

- **Recording results:** each `ds sync` writes its steps' results, with the time, to `storybook/.generated/state.json`, which is gitignored. That covers each of its triggers too: the agent hook, `npm run dev`, and the pre-commit check. The diagram shows "as of" that time.
- **Stale stages:** a stage is also marked stale when a source it reads changed after its last run, as Dagster does. The agent hook makes this rare.

### 3. Change scenarios: the playbook's rows, run through `affected.ts`

- **Picking a scenario:**
  - the picker lists the eight change types in the brief's playbook table;
  - each is a small set of example paths, such as `tokens/semantic/base.json` for "edit a token value";
  - beside it, "pick a source file" runs the same computation on any path in the repository.
- **For a pick, the page shows:**
  - the stages it affects, split into "runs on your machine" (the `ds sync` steps, in order, with their commands) and "runs in CI" (the tests and Storybook's build);
  - the files that change. For a token or a component this comes from the analysis's blast radius (the components that bind the token, and their outputs). Otherwise it lists the output folders of the affected stages;
  - the version bump, from the playbook and labelled that way until m7-versioning computes it.
- **Scenarios whose tools don't exist yet:** "add a component" needs `ds new`, and deprecate, rename, and remove need m7-deprecation. They still show, with their planned stages dashed and named by milestone. Each fills in when its task lands.

### 4. Data and pages

- `ds analyze` becomes implemented and joins `ds sync`'s steps after `ds generate`. Like the navigation data, its output is gitignored, so there is no new drift check.
- `analysis.json` holds:
  - the pipeline layout and scenarios;
  - Dependencies and Styling, as approved.
- `ds analyze --json` prints the same for agents.
- **Pages:** Architecture / Pipeline, then Architecture / Dependencies and Architecture / Styling.
- **Delivery:** in sequence, each its own pull request against main:
  1. m7-diagram (the stage, the layout, state, and scenarios);
  2. m7-analysis (the two analysis pages).

## Decisions for the owner

1. **Draw the diagram with a layout computed by `ds` and hand-written SVG, with no new dependency** (1). The alternative is React Flow with dagre, two dependencies, for pan, zoom, and a minimap the 39 stages do not need today.
2. **Take each stage's state from the last local run, recorded by `ds sync`** (2). The alternative is reading CI's latest run on main through `gh`. That needs network access and a token whenever the page data is built, and it shows main rather than your branch.
3. **Offer all eight playbook scenarios, with the parts whose tools don't exist yet shown as planned, plus a free pick of any source file** (3). The alternative offers only the scenarios that work end to end today: edit a token, edit a spec, and change the pipeline.

## If you approve

- m7-diagram builds:
  - the `ds analyze` stage (pipeline layout, scenarios, state) with tests over the sample project;
  - state recording in `ds sync`;
  - the Architecture / Pipeline page with its table view;
  - a CI step, and an ADR.
- m7-analysis then adds Dependencies and Styling to the same stage and pages.
- Neither changes a spec or a React template, so the spec and accessibility reviewers don't apply.
- **The brief:** the Living Pipeline Diagram section names `ds analyze` and the state sources, and Progress Visibility names "not checked here".

## Sources

- Nx, explore the graph and affected: https://nx.dev/docs/features/explore-graph, https://nx.dev/docs/features/ci-features/affected
- GitHub Actions, the visualization graph: https://docs.github.com/en/actions/how-tos/monitor-workflows/use-the-visualization-graph
- Dagster, asset health status: https://docs.dagster.io/guides/observe/asset-health-status
- React Flow, layouting: https://reactflow.dev/learn/layouting/layouting
