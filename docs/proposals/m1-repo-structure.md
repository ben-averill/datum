# Proposal: repo structure and milestone 1 plan

- Date: 2026-12-06
- Status: Accepted (2026-12-06, by Ben Averill, with all six recommendations; license holder Ben Averill). Recorded as [ADR 003](../decisions/003-repo-structure.md).
- Covers: the full repo layout for v1, and exactly what milestone 1 (foundation and visibility) will create

Once approved, this proposal becomes ADR 003 (repo structure). ADR 002 is "why spec-first", as the brief requires for milestone 1.

## Guiding rules

1. Source folders are the only places changes are authored: `/tokens`, `/specs`, `progress.yaml`, `pipeline.yaml`, `/docs/decisions`, `/templates`.
2. Generated folders carry a `GENERATED.md`, are read-only for humans and agents, and are checked for drift in CI.
3. A folder is created in the milestone that first puts something real in it. An empty folder or a stale `AGENTS.md` is worse than none, so milestone 1 creates only what it uses.
4. One package manager, one language for tooling: npm workspaces and TypeScript.

## Full v1 layout

Milestone column: when the folder first appears. Kind: S = source (hand-authored), G = generated (do not edit), T = tooling.

```
datum/
  AGENTS.md                    S  M1  primary agent entry point
  CLAUDE.md                    S  M1  one line: read AGENTS.md
  README.md                    S  M1  human entry point
  LICENSE                      S  M1  MIT
  progress.yaml                S  M1  phases, milestones, tasks, sessions, blockers
  PROGRESS.md                  G  M1  generated from progress.yaml
  pipeline.yaml                S  M1  stages, edges, and the command for each stage
  package.json                 T  M1  npm workspaces root, scripts call ds
  tsconfig.base.json           T  M1
  .nvmrc                       T  M1
  .editorconfig, .gitignore    T  M1

  .github/
    workflows/ci.yml           T  M1  skeleton, grows each milestone
    pull_request_template.md   T  M1  what changed, why, milestone, screenshots

  .claude/
    settings.json              T  M1  permission denies and hooks
    hooks/                     T  M1  session-start and stop handoff scripts
    commands/                  T  M1  handoff, status (more later: new-component, release)
    skills/                    T  M1  write-adr (more later: write-spec)
    agents/                    T  M5  spec reviewer, accessibility checker
    launch.json                T  M0  local preview servers (exists)

  cli/                         T  M1  the ds CLI (package @datum/cli, bin: ds)
    src/commands/              status, validate, progress (M1); build, generate, new (later)
    src/stages/                one module per pipeline.yaml stage
    test/

  schema/                      S  M1  JSON Schemas, versioned
    AGENTS.md                  S  M3
    progress.schema.json       S  M1
    pipeline.schema.json       S  M1
    spec.schema.json           S  M3

  tokens/                      S  M2  DTCG source plus resolver.json
    AGENTS.md                  S  M2
  specs/                       S  M3  one folder per component
    AGENTS.md                  S  M3
    button/button.spec.yaml    S  M3
    button/button.mdx          S  M7  long-form hand-written guidance
  generators/                  T  M1  code, figma, docs, progress
    AGENTS.md                  S  M2
    progress/                  T  M1  progress.yaml to PROGRESS.md and Storybook data

  packages/
    tokens/                    G  M2  CSS, TypeScript, Swift outputs (the versioned token package)
    react/                     G  M4  generated components
  stories/                     G  M4  generated component stories

  storybook/                   T  M1  Storybook app (workspace)
    .storybook/                T  M1  config, toolbar, theme
    pages/                     T  M1  Start Here, Project Status (MDX, display only)
    blocks/                    T  M1  React doc blocks: ProgressBar, MilestoneList, ActivityLog
    .generated/                G  M1  JSON built from progress.yaml and pipeline.yaml, gitignored

  docs/
    decisions/                 S  M0  ADRs, numbered (001 exists)
    proposals/                 S  M1  proposals awaiting approval (this file)
    governance/                S  M7  contribution process, naming rules
  templates/                   S  M1  adr.md now; spec.yaml (M3), component-docs.mdx (M7)

  spike/                       T  M0  frozen reference, excluded from workspaces and CI
```

Two additions to the brief's proposed structure, with reasons:

- **`/cli`**: the brief names the `ds` CLI but gives it no home. It is a workspace package so its tests and types sit beside it.
- **`/packages/tokens`**: the brief versions "the token package" but lists no folder for it. Token outputs go here, mirroring `/packages/react`.

## Milestone 1 scope

Exactly these, nothing from later milestones:

1. **Git and branches.** `git init`, default branch `main`, first commit on `main`, then all later work on branches with pull requests.
2. **Root files.** `AGENTS.md`, `CLAUDE.md`, `README.md`, `LICENSE` (MIT), `.nvmrc`, `.editorconfig`, `.gitignore`, `package.json` with workspaces `cli`, `storybook`.
3. **ADRs.** `templates/adr.md`, ADR 002 (why spec-first), ADR 003 (repo structure, from this proposal).
4. **progress.yaml and PROGRESS.md.** Schema-validated `progress.yaml` seeded with all phases and milestones from the brief, with the spike recorded as done. `PROGRESS.md` is generated from it.
5. **pipeline.yaml.** Every stage in the brief declared up front. Stages not built yet are `status: planned`, so the future diagram shows the whole pipeline from day one. M1 implements only the progress stages.
6. **ds CLI (M1 commands).**
   - `ds status [--since <date>] [--json]`: current phase, milestone, next task, blockers, recent sessions. Falls back to `git log` when `progress.yaml` has no entry since that date.
   - `ds validate [--json]`: validates `progress.yaml` and `pipeline.yaml` against their schemas, and checks that every implemented stage in code is declared in `pipeline.yaml` and the reverse. Errors use file, field, expected, and fix.
   - `ds progress`: regenerates `PROGRESS.md` and the Storybook data.
   - Every command is non-interactive, supports `--json`, and exits non-zero on failure.
7. **Storybook shell.** Start Here page (current phase, milestone progress bars, next task, blockers, recent agent activity, links to sections) and Project Status page (progress per phase and milestone, blockers, since-you-were-away summary, timeline). Both read generated JSON only. "Failing checks" shows local `ds validate` results in M1; CI results come in M5.
8. **Session enforcement.**
   - `.claude/settings.json` denies `git push` to `main`, force pushes, and `gh pr merge`.
   - SessionStart hook prints the progress summary into the session.
   - Stop hook blocks stopping when source files changed but `progress.yaml` did not, and asks for the handoff.
   - `/handoff` command and a `write-adr` skill.
   - The brief's test: one session deliberately skips the handoff, and both the hook and CI must catch it.
9. **CI skeleton** on every pull request: install, `ds validate`, drift check (`PROGRESS.md` matches `progress.yaml`), progress check (source changed means `progress.yaml` changed), Storybook build.
10. **Wrap-up.** Update `AGENTS.md`, write the milestone 1 summary entry in `progress.yaml`, stop for review.

Not in M1: tokens, specs, component generators, Figma, the pipeline diagram (M7), other Storybook sections.

## Decisions needed from you

Each has a recommendation. Approving this proposal as written accepts all recommendations.

1. **Dependencies.** The brief asks me to check before adding anything beyond the core stack. Proposed for M1:
   - Core stack (assumed approved): `typescript`, `react`, `react-dom`, `storybook` with `@storybook/react-vite`, `vite`, `style-dictionary` (M2).
   - Beyond the core stack, needing your approval: `yaml` (parse `progress.yaml` and `pipeline.yaml`; zero dependencies) and `ajv` (JSON Schema validation, also used for specs in M3).
   - Deliberately avoided: CLI frameworks (Node's built-in `parseArgs` instead), test frameworks (Node's built-in `node:test` for M1), `tsx` (see the Node version decision below).
2. **Node version.** Recommend Node 24 LTS in `.nvmrc`. It runs TypeScript directly (type stripping) with no build step or `tsx`. You have Node 22.16 installed, so this means installing Node 24. The alternative is staying on 22 and running the CLI with the `--experimental-strip-types` flag.
3. **GitHub.** Recommend a private GitHub repo until launch, made public in the launch phase. Branch protection on `main` (pull request, passing checks, one approval). Creating the repo is something I will only do on your explicit go-ahead, or you can create it and give me the URL.
4. **Bot account.** The brief has agents commit through a separate bot account so you can approve their pull requests. You need to create that GitHub account yourself (I can't create accounts). Until it exists, I'll work on branches locally and you'll review the diffs here.
5. **License holder.** MIT needs a copyright line. Recommend `Copyright (c) 2026 <your name>`. Tell me the name to use, or I'll use `the Datum authors`.
6. **Spike folder.** Recommend keeping `/spike` frozen as a reference until milestone 2 ports the resolver adapter and CSS rules, then deleting it (git history keeps it).
