# ADR 034: ds sync runs the steps a change affects, in pipeline order, after each save, each agent edit, and before each commit

- Date: 2026-12-12
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-12, by Ben Averill, merging PR 65)

## Context

Turning sources into outputs took several commands, and people had to remember which ones a change needed:
- A token or spec change needs `ds build`, then `ds generate`, then `ds figma sync`, and `ds progress` for the Storybook data. A progress.yaml edit needs `ds progress`, and an ADR edit needs `ds generate` (ADR 033).
- `ds sync` (ADR 031) ran build, generate, and Figma in a fixed order, every time. It left out `ds progress`.
- A forgotten step showed up only when CI's drift check failed on the pull request.

Two parts of the brief bear on this:
- The CLI is to read `pipeline.yaml` to decide what runs and in what order. Until now only `ds validate` read it, to check that stages and code agree.
- The brief lists `ds check`, a planned command that runs validate, build, and generate as a dry run and reports what would change.

At the end of milestone 7's docs task, the owner asked for the manual steps to run automatically, in the right order.

Measured on this repo, build, generate, and progress each take about a second. When nothing changed, they rewrite no file (`writeOutput`).

## Decision

1. **The steps and their order come from `pipeline.yaml`** (`cli/src/lib/affected.ts`).
   - **Which steps.** A changed path belongs to the source stages whose `paths` hold it. Every implemented stage downstream of those, through any edge, runs.
   - **Steps are commands.** Stages map to steps by their `command`: `ds build`, `ds generate`, `ds figma sync`, `ds progress`.
   - **Order.** Steps run in the order the edges between their stages give: today, build, generate, figma sync, progress. A planned stage joins once it is implemented.
   - **Code changes.** A change under `cli/src/`, `generators/`, or `schema/` reruns every step. That code is not a source in the pipeline, but it can change any output.
   - **Everything else.** Any other path needs no step.
2. **`ds sync` covers every output.** `ds progress` joins the steps.
   - **`ds sync [path...]`** runs only the steps the paths need.
   - **`--skip-figma`** leaves the Figma file alone.
   - **`--check`** runs each step's check, as before.
   - **Quieter output.** Build and generate now list only the files they changed.
3. **It runs at three points:**
   - **`npm run dev` (`ds dev`)** starts Storybook and watches the sources and that code. After a 300 ms pause in saves, it runs `ds sync` for the saved paths. It keeps a Figma bridge open, so while the Desktop Bridge plugin is open in the Datum file the Figma step runs too, and when the plugin connects the file catches up. Without the plugin the Figma step is skipped, with a note.
   - **The agent hook.** A Claude Code PostToolUse hook (`ds hook post-edit`) runs `ds sync <path> --skip-figma` after an agent writes a source file. It tells the agent what ran, or what failed, and never blocks: a file mid-edit may not validate yet.
   - **The git pre-commit hook** (`.githooks/pre-commit`, `ds hook pre-commit`) blocks a commit that would carry a source without its outputs. For the staged paths, it runs each affected step's check, offline. Then it requires every file those steps wrote to be staged as well. It writes nothing; it names the command to run and the files to stage. `git commit --no-verify` skips it. `npm install` turns it on: its `prepare` script runs `ds hook install`, which sets `core.hooksPath` to `.githooks` and never fails an install.
4. **CI is unchanged.** It still runs every check on every pull request. The hooks catch problems earlier, not instead.

## Alternatives considered

- **Always run every step.** Simple, and at a second a step it is affordable. But it would sync Figma on every save, a progress.yaml edit would rebuild tokens, and the steps' order would stay hard-coded where the brief asks for the pipeline to decide it.
- **A dependency for the git hook or the watcher** (husky, lint-staged, chokidar, concurrently). Each adds a package beyond the core stack to do what `core.hooksPath`, `fs.watch`, and `child_process` already do in Node 22.
- **A pre-commit hook that regenerates and stages the outputs itself.** Outputs would enter a commit unseen, and a partial staging (`git add -p`) could carry outputs for changes the commit leaves out. Blocking with the fix keeps the author in charge of what a commit holds.
- **Running the agent hook once per turn, at Stop.** One run instead of several, but the agent learns of a failure only after it has finished. At a second a step, after each edit is affordable and gives feedback where the edit was made.
- **Declaring each generator's code paths as stage `paths`.** More precise than rerunning every step for any code change, but a list to maintain per stage, for edits that are rare and cost seconds.

## Consequences

- **Forgetting a step stops being a CI failure.** It becomes a regenerated file on save, a line in the agent's context, or a blocked commit that names the fix.
- **The pipeline decides.** A stage added to `pipeline.yaml` with a `ds` command joins `ds sync` without code changes. Once PR 64 merges, `generate-docs` is implemented, so an ADR edit runs `ds generate` without any change here.
- **What `ds check` was for is covered.** `ds sync --check` with paths checks exactly what a change affects.
- **Work-file rule.** Generated files no longer count as work for the handoff check: all of `packages/`, and `figma.config.json`.
- **Commits take a few seconds longer** when they stage sources: up to four checks, about five seconds in all.
- **Not covered:**
  - **Edits through a shell command.** The agent hook sees only file-writing tools. The pre-commit check catches those.
  - **Partial staging.** The pre-commit check compares the outputs with the sources on disk, not in the index. A commit that stages part of a source change can pass with the other part unstaged.
- **Two hooks write.** The agent hook and `ds dev` both write outputs. Running both at once is safe, because a step that finds its outputs current writes nothing. Windows file locks are retried (`writeOutput`).

## Industry practice

- **Build graphs decide what reruns.** Make, Bazel, Nx, and Turborepo compute affected targets from a dependency graph and changed files, so a change rebuilds only what depends on it. Here, `pipeline.yaml` is the graph.
- **Pre-commit hooks that check, not fix,** are the common pattern for generated code (for example, `go generate` drift checks and the pre-commit framework's "files were modified by this hook" failure). The developer reruns the generator and stages the result.
- **`core.hooksPath` with a committed hooks folder** is git's built-in way to share hooks. husky uses it under the hood.
- **Watch mode with a dev server** (Style Dictionary's watch, Storybook's own hot reload) is how design-system repos keep generated output current while editing.

## Links

- [ADR 031](031-ds-figma-sync-speaks-the-desktop-bridge-protocol-itself.md): `ds sync` and the Figma bridge
- [ADR 026](026-one-required-check-gates-every-pull-request.md): CI's checks, which stay the backstop
- [Product brief, Pipeline Definition and CLI Design](../product-brief.md)
- `cli/src/lib/affected.ts`, `cli/src/commands/sync.ts`, `cli/src/commands/auto.ts`, `cli/src/commands/dev.ts`, `.githooks/pre-commit`, `.claude/settings.json`, `cli/test/sync.test.ts`
