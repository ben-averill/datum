# Datum

A small, unbranded design system built around a single source of truth. Component specs (YAML) and design tokens (DTCG JSON) are the only places changes are authored; Figma components, React components, Storybook stories, and docs are generated from them.

Datum is an exploration template: a place to explore how design systems can be built, which keeps changing as the field does. Design systems created from it later will each reflect what it was at the time; none are created from it yet.

## Status

The seven build milestones are done. Next is the first exploration round: reviewing the pipeline against how design systems are built today, and choosing what to simplify, replace, or try. [PROGRESS.md](PROGRESS.md) has the current task list, and Storybook shows the same on its Start Here page.

Working today:

- **Tokens:** two brands, light and dark, and two densities, eight combinations in all, built to CSS, TypeScript, Swift, and Figma variables, with contrast checked in every one.
- **Components:** Icon and Button, each generated from one spec as React (on React Aria), Storybook stories, a docs page, and a Figma component set linked with Code Connect.
- **Quality:** every pull request runs accessibility, visual regression, and generator snapshot tests.
- **Pipeline:** one command, `npm run sync`, carries a change to every output, Figma included. Storybook draws the pipeline from the same file the CLI runs.

Storybook's Architecture section also shows each component's dependencies, how components use the tokens, and the blast radius of a change, and the steps for each kind of change. Agents get the same system as [llms.txt](llms.txt), a compact manifest (`packages/manifest/manifest.json`), [DESIGN.md](DESIGN.md), each brand's values and component recipes in Google Labs' design.md format, and three Agent Skills in [skills/](skills/) (setup, buttons, review), installed with `npx skills add ben-averill/datum`; all are shown in Storybook's Agents section.

Datum releases as one version, computed by `ds release` from what changed in the API since the last release, with a generated [CHANGELOG.md](CHANGELOG.md); each release is a GitHub Release with the packed packages (Storybook's Architecture / Releases). The docs are published for each release at [ben-averill.github.io/datum](https://ben-averill.github.io/datum/), one folder per version with a version menu, and `next/` for main.

To contribute, read [CONTRIBUTING.md](CONTRIBUTING.md). Color and type values are placeholders for now.

## Getting started

Requires Node 26 (see `.nvmrc`); Node 22.16 or later also works.

```sh
npm install              # also turns on the pre-commit hook
npm run status           # phase, milestone, next task, checks
npm run dev              # Storybook at http://localhost:6006, regenerating as you save a source
```

Storybook warns at startup that it cannot read props under TypeScript 7; ignore it, since the generated stories take Controls from the spec instead ([ADR 021](docs/decisions/021-generated-stories-show-every-combination-under-a-toolbar.md)).

To run the steps yourself:

```sh
npm run validate         # check every source, with errors that name the file, field, expected value, and fix
npm run build            # write packages/tokens/, packages/icons/, and packages/specs/
npm run generate         # write packages/react/, stories/, packages/docs/, and packages/figma/
npm run sync             # all of it in order, then update the open Figma file (add -- --skip-figma to leave Figma alone)
npm test                 # CLI and generator tests
npm run test-storybook   # every story as a test in Chromium (run npx playwright install chromium once first)
```

Updating Figma needs the Datum file open with the Figma Desktop Bridge plugin running. [AGENTS.md](AGENTS.md) describes every command in full.

## How the repo works

Edit the sources; never edit generated files by hand.

| Source | What it holds | What it generates |
| --- | --- | --- |
| `tokens/` | DTCG tokens and their resolver document (brand, theme, and density axes) | `packages/tokens/`: CSS, TypeScript, Swift, Figma variables, and the token explorer's data |
| `icons/icons.yaml` | The curated Lucide icon set; `npm run ds -- icon add <name>` grows it | `packages/icons/` |
| `specs/` | One YAML spec per component | `packages/specs/` (every combination, resolved), `packages/react/`, `stories/`, `packages/docs/`, and `packages/figma/` |
| `progress.yaml`, `logs/sessions/` | Phases, milestones, and tasks; and the session log | `PROGRESS.md` and Storybook's status pages |
| `pipeline.yaml` | Every pipeline stage and the order they run in | Storybook's Architecture / Pipeline page |

- Generated packages are committed, and CI fails when they differ from their sources. A pre-commit hook catches the same thing earlier and names the fix.
- Before editing tokens or specs, read [tokens/AGENTS.md](tokens/AGENTS.md) or [specs/AGENTS.md](specs/AGENTS.md).
- Agents start at [AGENTS.md](AGENTS.md); agents using the system, not changing it, start at [llms.txt](llms.txt).

## Decisions

Every significant decision is recorded as an ADR in [docs/decisions](docs/decisions). Good places to start:

- [ADR 002](docs/decisions/002-spec-first.md): why spec-first
- [ADR 004](docs/decisions/004-axis-model.md): the brand, theme, and density axes
- [ADR 012](docs/decisions/012-layered-bindings-in-a-fixed-order.md): how a spec binds tokens in layers
- [ADR 017](docs/decisions/017-generated-react-builds-on-react-aria-components.md): why the React components build on React Aria
- [ADR 030](docs/decisions/030-figma-is-generated-as-plugin-chunks-run-through-the-figma-console-mcp.md): how Figma is generated
- [ADR 034](docs/decisions/034-ds-sync-runs-the-steps-a-change-affects-automatically.md): how a change runs only the steps it affects

The [product brief](docs/product-brief.md) holds the full scope and plan.

## License

[MIT](LICENSE)
