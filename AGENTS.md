# AGENTS.md

Datum is a small, unbranded design system where YAML specs and DTCG tokens are the only source of truth. React, Storybook, Figma, and docs are generated from them by the `ds` CLI. It is an exploration template: the pipeline is what is being explored, it keeps changing as the landscape of design systems does, and it has no finished state (the brief's Purpose). No systems are created from it yet, so do not add tooling for that unless the owner asks. The product brief, [docs/product-brief.md](docs/product-brief.md), is the source of truth for scope and plan.

## Start of a session

1. Read [PROGRESS.md](PROGRESS.md), or run `npm run status`. In Claude Code the SessionStart hook prints it for you.
2. Work on the task named as `next` in `progress.yaml`, inside the current milestone. Work one milestone at a time; each ends with a stop for owner review.
3. Before changing a past decision, read its ADR in [docs/decisions](docs/decisions).
4. Before a change to tokens, specs, or the pipeline, read its playbook in [packages/docs/playbooks.md](packages/docs/playbooks.md): the steps for each kind of change, in order, generated from `pipeline.yaml` (ADR 037).

## Source of truth

Author changes only in source files. Everything generated is rebuilt by `ds`, never edited by hand.

| Path | Kind | What it holds |
| --- | --- | --- |
| `progress.yaml` | source | Phases, milestones, tasks, blockers, and the next task |
| `logs/sessions/` | source | The handoff notes: one file per milestone, `<milestone>.yaml`, oldest first; the first session of a milestone creates its file (ADR 045) |
| `pipeline.yaml` | source | Every pipeline stage, its command, and its status, and the change scenarios, each with its playbook steps (ADRs 035, 037) |
| `tokens/` | source | DTCG token files and `resolver.json`; read `tokens/AGENTS.md` before editing |
| `schema/` | source | JSON Schemas for the YAML sources, including `spec.schema.json` for component specs |
| `icons/` | source | `icons.yaml`: the curated Lucide glyphs and whether each mirrors in right-to-left layouts; grow it with `ds icon add` |
| `specs/` | source | Component specs, `<name>/<name>.spec.yaml`, and `categories.yaml`; read `specs/AGENTS.md` before editing |
| `skills/` | source, with generated `references/` | Published agent skills for people building with Datum, `<name>/SKILL.md` in the Agent Skills format, written by hand; `ds validate` checks its front matter and every component, prop, value, glyph, token, link, and command it names. Each skill's `references/` is copied by `ds generate` from the generated docs it links (ADR 040). Not the contributor skills in `.claude/skills/` |
| `docs/decisions/` | source | ADRs, numbered `NNN-title.md`; a `- Components:` line names the specs an ADR shaped, so their docs pages list it (ADR 033) |
| `docs/proposals/` | source | Proposals awaiting owner approval |
| `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` | source | For people contributing: who decides what, the three sizes of change, the review, and when a new semantic token is justified, linking the rules here rather than restating them; and the code of conduct. Written by hand; Storybook's Governance pages show them (ADR 044) |
| `.github/ISSUE_TEMPLATE/`, `.github/pull_request_template.md` | source | The issue forms (token request, component request, bug) and the pull request template; `ds validate` checks that they, CONTRIBUTING.md, and CODE_OF_CONDUCT.md link only files that exist (ADR 044) |
| `logs/authoring/` | source | The authoring log: one file per task branch of what the agent read, wrote, and checked, with paths and times only (ADR 028). Written by `ds log import` at each handoff, never by hand (ADR 045) |
| `templates/` | source | Templates for ADRs (later: specs, component docs) |
| `.githooks/` | tooling | `pre-commit`, the git hook that checks a commit's outputs against its sources (`ds hook pre-commit`, ADR 034); `npm install` points git here |
| `.claude/` | tooling | Claude Code settings and hooks (SessionStart, Stop, and the PostToolUse hook that regenerates after each edit), `commands/`, `skills/` (`write-adr`), and `agents/`: the `spec-reviewer` and `accessibility-checker` subagents (ADR 027) |
| `cli/` | tooling | The `ds` CLI: `src/commands`, `src/stages` (one module per pipeline stage), `src/lib/tokens` (the resolver adapter, token checks, and one module per token output), `test` (token output snapshots in `test/fixtures/outputs`; every other generator stage's output in `test/fixtures/snapshots/<stage>/`, built from the frozen sample project in `test/fixtures/project`; sample specs for spec validation in `test/fixtures/specs`) |
| `generators/` | tooling | Generators; `progress/` renders PROGRESS.md and Storybook data, `react/` writes the React components (a template per component, with props and CSS from its spec), `stories/` writes their Storybook stories, `figma/` writes the Figma chunks (a runtime, and a template per component) |
| `storybook/` | tooling | Storybook app; `pages/` and `blocks/` display generated data only (Foundations/Tokens reads `packages/tokens/`, Foundations/Iconography reads `packages/icons/`), styled with Datum tokens from `packages/tokens/css/datum.css` |
| `packages/tokens/` | generated | From `tokens/` by `ds build`: CSS, TypeScript, Figma variables, Swift, the explorer data, and `package.json` (`@datum/tokens`, at Datum's version) (committed; see its `GENERATED.md`) |
| `packages/icons/` | generated | From `icons/` and the pinned Lucide release by `ds build`: `icons.json`, Lucide's `LICENSE`, and `package.json` (`@datum/icons`, at Datum's version) (committed; see its `GENERATED.md`) |
| `packages/react/` | generated | From `specs/`, the icon set, and `generators/react/` by `ds generate`: TypeScript source, `src/<component>/` per component and `src/styles.css` (committed; see its `GENERATED.md`) |
| `packages/figma/` | generated | From the Figma variable payload, `packages/specs/`, the icon set, and `generators/figma/` by `ds generate`: Plugin API chunks run in the Figma file by `ds figma sync`, in `manifest.json` order, and `code-connect/`, the Code Connect templates (committed; see its `GENERATED.md`, ADRs 030 to 032) |
| `packages/docs/` | generated | From the specs, `packages/specs/`, the token values, the ADRs' Components lines, `pipeline.yaml`'s scenarios, and `generators/docs/` by `ds generate`: `<name>.json`, each component's Storybook Docs page (`storybook/blocks/docs.tsx`), `<name>.md`, the same page for agents; `playbooks.md`, the change lifecycle playbooks; and `migration.md`, the migration guide, from the deprecations and `releases/` (committed; see its `GENERATED.md`, ADRs 033, 037, and 042) |
| `figma.config.json` | written by `ds figma sync` | The Code Connect settings, with each template's placeholder mapped to its node's URL in the Figma file. Not from the sources: commit it after a sync that changes it (ADR 032) |
| `packages/specs/` | generated | From `specs/` by `ds build`: each spec's resolved table, every combination with each part property resolved to a token (committed; see its `GENERATED.md`) |
| `packages/manifest/` | generated | From `packages/docs/`, the token values, the icon set, `pipeline.yaml`'s scenarios, and `generators/manifest/` by `ds generate`: `manifest.json`, a compact index for agents of every component (props, parts, states, accessibility, usage, bindings by part property), the bindable tokens and what binds them, the icons, and the playbooks, with links to the files that hold every row and value; its shape is `schema/manifest.schema.json` (committed; see its `GENERATED.md`, ADR 038). Not `packages/figma/manifest.json`, the Figma chunk order |
| `llms.txt` | generated | By `ds generate` with the manifest: the map of the Markdown docs for agents using the system, in the llmstxt.org format (ADR 038) |
| `packages/design/` | generated | From the token values, `packages/docs/`, the manifest, and `generators/design-md/` by `ds generate`: `<brand>/DESIGN.md` for each brand, in Google Labs' design.md format (values and component recipes as YAML front matter, then the format's sections), linted with `@google/design.md` (committed; see its `GENERATED.md`, ADR 039) |
| `DESIGN.md` | generated | By `ds generate`: the default brand's DESIGN.md, for agents that need the system's design context (ADR 039) |
| `releases/` | written by `ds release` | `<version>.json`, the API at each release (components, props, events, states, bindable tokens and their values, icons, skills, and each item's deprecation), committed and never edited; the next version is computed against the newest (ADR 041), and an item can be removed only if the newest records it as deprecated (ADR 042) |
| `gh-pages` branch | written by the Docs workflow | The docs site at `homepage` in `package.json`: `v<version>/` per release (written once), `next/` for main, `versions.json`, the root redirect, and the root `llms.txt`, assembled by `ds site`. Never edited by hand or merged (ADR 043) |
| `CHANGELOG.md` | written by `ds release` | Each release's API changes and merged pull requests; never edited by hand (ADR 041) |
| `PROGRESS.md` | generated | From `progress.yaml` and the newest five sessions in `logs/sessions/` by `ds progress` |
| `stories/` | generated | From `specs/` and `generators/stories/` by `ds generate`: one `<component>.stories.tsx` per component, rendered with `storybook/blocks/stories.tsx` (committed; see its `GENERATED.md`) |
| `storybook/__screenshots__/` | generated | Reference images, one per story and mode, made by the Update screenshots workflow in the pinned Playwright container (committed; ADR 023) |
| `storybook/.generated/` | generated | From `progress.yaml`, `logs/sessions/`, `pipeline.yaml`, `specs/`, and `logs/authoring/` by `ds progress`: status data, the Components navigation, the authoring log data, and `governance.json` for the Governance and Decisions pages (from CONTRIBUTING.md, CODE_OF_CONDUCT.md, the Rules sections of `tokens/AGENTS.md` and `specs/AGENTS.md`, this file's Source of truth table, the ADRs, and the proposals; it fails when one of those sections is missing, ADR 044); by `ds analyze`, `analysis.json` for the Architecture pages; by each `ds sync` run, `state.json`, each step's last result (all gitignored; ADR 035) |

Later milestones add more of `packages/` (generated, each with a `GENERATED.md`). Generated files say so in their header. To change generated output, change its source or its generator, then regenerate.

## Commands

Run from the repo root. Each command is non-interactive, accepts `--json`, and exits non-zero on failure.

- `npm run status`: phase, milestone, next task, blockers, checks, recent work. `npm run ds -- status --since YYYY-MM-DD` summarizes what changed since a date.
- `npm run validate`: checks `progress.yaml`, `logs/sessions/`, `pipeline.yaml`, the CI workflow's gate, the tokens, and the specs. Each error gives file, line, field, expected, and fix; apply the fix and rerun.
- `npm run build`: validates the tokens, the icon set, and the specs, resolves every brand, theme, and density, and writes `packages/tokens/`, `packages/icons/`, and `packages/specs/`. Commit the result with the source change; `npm run ds -- build --check` (run in CI) fails when they differ.
- `npm run generate`: validates, then writes `packages/react/`, `stories/`, `packages/docs/`, `packages/figma/`, `packages/manifest/` with `llms.txt`, and `packages/design/` with `DESIGN.md`, which it lints with `@google/design.md`, and each skill's `references/` (`npm run ds -- generate <component>` writes one component's folder, story, and docs). A spec without a template in `generators/react/` (or `generators/figma/`) is skipped and named. It fails when a template writes a color, a length, or a font by hand, naming the token with that value (ADR 025). Commit the result; `npm run ds -- generate --check` (run in CI) fails when they differ. `npm run typecheck` also typechecks the package and the Storybook workspace, stories included.
- `npm run sync`: every output from the sources, the Figma file included (ADRs 031, 034): `ds build`, `ds generate`, `ds figma sync`, `ds progress`, and `ds analyze`, in `pipeline.yaml`'s order, stopping at the first failure. Each run records its steps' results for the pipeline diagram (ADR 035). `npm run sync -- <path...>` runs only the steps those paths affect; `--skip-figma` leaves Figma alone; `--check` runs each step's check instead.
- `npm run dev`: Storybook, plus `ds sync` for each saved source (and for edits to `cli/src/`, `generators/`, `schema/`), with Figma while the plugin is open in the file (ADR 034).
- Automatic runs (ADR 034): after an agent writes a source file, a PostToolUse hook runs `ds sync <path> --skip-figma` and adds what ran or failed to the agent's context. Before each commit, `.githooks/pre-commit` (turned on by `npm install`) checks the staged sources' outputs and blocks when one is stale or unstaged, naming the fix; it writes nothing. Edits made through a shell command skip the agent hook, so run `npm run sync` after them.
- `npm run ds -- figma sync [component]`: runs `packages/figma/` in the open "Datum" file through the Figma Desktop Bridge plugin (Plugins > Development > Figma Desktop Bridge), all chunks or the preflight and one component's, and prints what each changed (ADR 031). It fails when `packages/figma/` is not current, so run `npm run generate` first. Only text styles, glyphs, and variants whose hash changed are rewritten; `--force` rewrites them all, to undo an edit made in Figma. `--prune` removes what the sources no longer list; `--check` stops before Figma, as CI does. After a run it rewrites `figma.config.json` if a node's URL changed; commit it.
- `npx figma connect publish`: sends the Code Connect templates to Figma (ADR 032). The Publish Code Connect workflow runs it on each merge to main that changes them or `figma.config.json`, with the repository secret `FIGMA_ACCESS_TOKEN`; run it by hand only to preview or test. It needs the Datum library published and `FIGMA_ACCESS_TOKEN` set to a token with Code Connect write and file content read scopes, both the owner's; `npx figma connect preview` shows the snippets first, except nested icons, which show only in Dev Mode. 
- `npm run ds -- icon add <name...>`: adds Lucide glyphs to `icons/icons.yaml` and rebuilds `packages/icons/`. It judges the right-to-left mirror flag from the name and prints why; pass `--mirror` or `--no-mirror` to override.
- `npm run ds -- release`: cuts a release, run by the owner (or an agent asked to) on a `release/v<version>` branch (ADR 041). Datum has one version, `version` in the root `package.json`, written into every package. It compares the API with the newest snapshot in `releases/` and computes the bump: removed or incompatible is major, added is minor, anything else patch, each one step lower before 1.0. `--bump <level> --reason <text>` raises it, never lowers it. It then rebuilds every package at the new version and writes `releases/<version>.json` and a `CHANGELOG.md` section. Never change the version by hand: `ds validate` and `ds release --check` (run in CI) fail on it. On merge, the Release workflow tags the version and creates a GitHub Release with the packed packages; npm is out of scope for v1.
- `npm run ds -- site <site-dir> [--next]`: writes this checkout's docs into a checkout of the `gh-pages` branch: the Storybook build (`npm run build-storybook` first) and the agent files in `v<version>/`, once per release, or `next/` with `--next`, then `versions.json`, the root redirect, and the root `llms.txt` (ADR 043). The Docs workflow runs it on each merge to main and after each release; start that workflow by hand with a version to backfill a tag. `--check` (run in CI) assembles a folder in a temporary site and checks every link in it.
- `npm run ds -- analyze`: writes `storybook/.generated/analysis.json` for the Architecture pages. For Pipeline: the diagram's layout, each stage's step, and the change scenarios in `pipeline.yaml`'s `scenarios`, which `ds validate` checks (ADR 035). For Dependencies and Styling: what each component places and binds, what each token references, and the blast radius code (`cli/src/lib/dependencies.ts`), read from `packages/specs/`, `packages/tokens/explorer.json`, and `tokens/`, so run it after `ds build`, as `ds sync` does (ADR 036). `--json` prints it; `--check` (run in CI) builds it without writing.
- `npm run progress`: regenerates PROGRESS.md and the Storybook data (status, Components navigation, and the authoring log). Run it after every edit to `progress.yaml`, `logs/sessions/`, or a spec.
- `npm run ds -- log import [transcript...]`: reads Claude Code transcripts into `logs/authoring/` (ADR 028). Each handoff runs it, once, before the commit (ADR 045); commit the files it changes.
- `npm run test-storybook`: every story as a test in Chromium, in each brand and theme, once right to left, and once compact, with axe-core on each and each spec's accessibility contract on its Accessibility story (ADR 022). On Linux it also compares each story's screenshot with its reference image (ADR 023); on Windows that comparison is skipped, so CI is where visual changes show. Run `npx playwright install chromium` once first.
- Reference images in `storybook/__screenshots__/` are made only in CI's pinned Playwright container: to accept a visual change, add the `update screenshots` label to the pull request (or run the Update screenshots workflow on the branch), review the image diffs it commits, then re-run the checks.
- `npm test`, `npm run typecheck`, `npm run storybook`, `npm run build-storybook`. Each token output has a snapshot built from a small fixture token set, and every other generator stage's whole output has one built from the sample project (ADR 024). After an intended output change, run `UPDATE_SNAPSHOTS=1 npm test` and review the diff; a failure lists each file as changed, new, or gone. CI also typechecks the Swift output with `swiftc`, which is not installed locally.

A new pipeline stage needs both a module in `cli/src/stages/` and an entry in `pipeline.yaml`; `ds validate` fails when they disagree. It also needs a step in `.github/workflows/ci.yml` (a generator with `--check`). A new CI job goes in the `checks` job's `needs`: `checks` is the one check branch protection requires, and `ds validate` fails when a job is outside it (ADR 026).

## Working rules

- Work on a branch (`m<N>/<topic>`) and open a pull request. Pushing to `main`, force pushing, and merging are the owner's; `.claude/settings.json` denies them.
- Ask the owner before adding a dependency beyond the core stack (TypeScript, React, Storybook, Vite, Style Dictionary, yaml, ajv).
- Record every significant decision as an ADR from `templates/adr.md` (the `write-adr` skill does this).
- Before opening a pull request that adds or changes a spec or a React template, run the two reviewers in `.claude/agents/` on each component it touches: `spec-reviewer` (API, naming, token intent, usage) and `accessibility-checker` (the APG pattern and WCAG 2.2 AA, beyond what the tests catch). Fix the must findings, and put each reviewer's verdict and open findings in the pull request (ADR 027). Without Claude Code subagents, follow the same file as a checklist.
- Keep the brief current. When a decision (an ADR, an owner's choice, or a change in what the repo does) contradicts or adds to `docs/product-brief.md`, update the brief in the same pull request, naming the ADR or file that holds the decision.
- Use throwaway placeholder token values until real color and type decisions are made.
- Write with commas, colons, or parentheses where an em dash might go. This holds for every doc, comment, and commit message.
- Commit messages and pull request descriptions carry no tool attribution lines.

## Ending a session

No session ends without a handoff. The Stop hook blocks stopping when files changed but no session was logged in `logs/sessions/`, and CI fails a pull request the same way. Run `/handoff` in Claude Code, or by hand:

1. If this session's decisions change what the brief says, update `docs/product-brief.md` (see "Keep the brief current").
2. In `progress.yaml`, update the status of every task you touched. A done task gets `completed` (date) and `by` (your agent name or the person).
3. Set `next` to the single recommended next task.
4. Append an entry to `logs/sessions/<milestone>.yaml`: `date`, `by`, `tasks`, a one-paragraph `summary` (what changed, why, what is next), and `files`.
5. In Claude Code, run `npm run ds -- log import`, which adds the session to the authoring log.
6. Run `npm run progress`, then `npm run validate`. Done when both pass. Commit the log and session files with the work.

At the end of a milestone, also set the milestone `status: done` with a short `summary`, then stop for owner review.
