# ADR 003: Repo structure, tooling, and the milestone 1 foundation

- Date: 2026-12-06
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-06, by Ben Averill, approving the proposal with all six recommendations). Amended by [ADR 045](045-sessions-in-one-file-per-milestone-and-the-authoring-log-written-at-handoff.md): a session logged in `logs/sessions/` proves the handoff, not a `progress.yaml` update

## Context

The brief asks for the repo structure to be proposed in detail and approved before scaffolding. It names the top-level folders (`/tokens`, `/specs`, `/schema`, `/generators`, `/docs/decisions`, `/templates`, `.claude`), asks for root and nested `AGENTS.md` files, `GENERATED.md` markers on generated folders, a `ds` CLI, progress tracked as data, and layered session enforcement. It leaves open the CLI's home, the token package's folder, the package manager, the Node version, the GitHub setup, and the license holder.

The full proposal, with the complete v1 folder tree and when each folder first appears, is [docs/proposals/m1-repo-structure.md](../proposals/m1-repo-structure.md). This ADR records what was decided and how milestone 1 built it.

## Decision

1. **Source, generated, and tooling folders are separate**, and AGENTS.md maps every top-level path to its kind. Source: `progress.yaml`, `pipeline.yaml`, `schema/`, `docs/decisions/`, `docs/proposals/`, `templates/`, and later `tokens/` and `specs/`. Generated: `PROGRESS.md`, `storybook/.generated/`, and later `packages/` and `stories/`. Tooling: `cli/`, `generators/`, `storybook/`, `.claude/`, `.github/`.
2. **A folder appears in the milestone that first puts something real in it.** No empty folders, no placeholder AGENTS.md files.
3. **Two additions to the brief's layout:** `cli/` (the `ds` CLI as a workspace package, `@datum/cli`), and `packages/tokens/` (the versioned token package, arriving in M2 beside `packages/react/`).
4. **Tooling.** npm workspaces (`cli`, `storybook`) and TypeScript everywhere. Node runs the TypeScript directly through type stripping, with no build step. `.nvmrc` pins Node 26, the active LTS (changed from 24 during the M1 review, by Ben Averill, for its longer support window); `cli/bin/ds.mjs` also supports Node 22.16 or later by re-launching with `--experimental-strip-types`.
5. **Dependencies.** Core stack: TypeScript, React, Storybook with `@storybook/react-vite`, Vite, and Style Dictionary (M2). Approved beyond it: `yaml` and `ajv`. Node built-ins cover argument parsing (`parseArgs`) and tests (`node:test`).
6. **Every pipeline stage is declared in `pipeline.yaml`** from day one, with `status: planned` until built, and each implemented stage has a module in `cli/src/stages/`. `ds validate` fails when the two disagree, so the future pipeline diagram cannot lie.
7. **Session enforcement is layered:** a Claude Code SessionStart hook prints status; a Stop hook blocks stopping when work files changed without a matching `progress.yaml` update; CI runs `ds validate --base` to fail a pull request the same way; `ds status` reconstructs recent work from git when the log is behind.
8. **Review gate.** Agents work on branches and open pull requests. `.claude/settings.json` denies pushes to `main`, force pushes, and `gh pr merge`. The GitHub repo is private until launch, with branch protection on `main`; it is created only on the owner's explicit go-ahead. Agents commit and open pull requests as the owner's own account, `ben-averill`, with no separate bot account (revised 2026-12-06 during the M1 review, by Ben Averill). GitHub does not let an account approve its own pull request, so branch protection on `main` requires a pull request and passing checks with zero required approvals, and the human gate is the merge itself: only the owner merges, and agents are denied `gh pr merge`. Agent work stays identifiable through its `m<N>/` branch, its pull request, and the `by` field of its `progress.yaml` session entry.
9. **License.** MIT, copyright Ben Averill.
10. **Spike.** `/spike` stays frozen as a reference until M2 ports the resolver adapter and CSS rules, then it is deleted.

### Where milestone 1 differs from the proposal

- **Hooks live in the CLI, not in `.claude/hooks/`.** The hooks are `ds hook session-start` and `ds hook stop`, so the handoff check shares code with `ds validate --base` and is covered by the same tests. `.claude/settings.json` calls them.
- **Generated folders without a `GENERATED.md`.** `storybook/.generated/` is gitignored, so a marker file would never reach a reviewer; `PROGRESS.md` carries a "generated, do not edit" header instead. Committed generated folders (`packages/`, `stories/`) get `GENERATED.md` when they arrive.

## Alternatives considered

- **pnpm or Yarn workspaces.** Both work; npm needs no extra install and is enough for two to five packages.
- **`tsx` or a compile step for the CLI.** Adds a dependency or a build artifact; Node's type stripping runs the same code with neither.
- **A CLI framework (commander, yargs) and a test framework (Vitest).** `parseArgs` and `node:test` cover M1. Vitest may return with generator snapshot tests in M5, as a dependency request.
- **A separate bot GitHub account for agent commits** (the brief's plan). It lets the owner formally approve agent pull requests, but the owner chose to keep all work on one account rather than run and secure a second one.
- **Hook scripts as standalone files.** Duplicates the handoff logic that CI also needs.
- **Creating every v1 folder now.** Empty folders and stale context files mislead agents; the brief calls an outdated AGENTS.md worse than none.

## Consequences

- Agents get one map (AGENTS.md) and one command surface (`ds`), and generated output is never a place to make changes.
- Every milestone updates AGENTS.md as folders arrive, and adds nested AGENTS.md files to `tokens/`, `specs/`, `schema/`, and `generators/` when those gain local rules.
- CI cannot run until the GitHub repo exists; until then the workflow is checked locally by running its commands.
- Until the GitHub repo exists, the owner reviews agent work as local branch diffs.
- The brief's "approval required" rule becomes "owner merges": GitHub records who merged each pull request, but not a separate approval. Hard enforcement that only the owner merges rests on the Claude Code permission denies, not on GitHub.
- The owner's machine and CI both run Node 26; the whole M1 check suite passes on it.

## Links

- [Proposal: repo structure and milestone 1 plan](../proposals/m1-repo-structure.md)
- [ADR 002](002-spec-first.md): spec-first authoring
- [AGENTS.md](../../AGENTS.md): the folder map and working rules
- [Product brief](../product-brief.md): Agent-Friendly Repo Conventions, Resuming Work, Session Enforcement, Human Review Gate
