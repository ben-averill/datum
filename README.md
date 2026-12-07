# Datum

A small, unbranded design system built around a single source of truth. Component specs (YAML) and design tokens (DTCG JSON) are the only places changes are authored; Figma components, React components, Storybook stories, and docs are generated from them.

Status: milestone 1 of 7 (foundation and visibility). See [PROGRESS.md](PROGRESS.md) for where things stand, or run Storybook for the Start Here page.

## Getting started

Requires Node 26 (see `.nvmrc`); Node 22.16 or later also works.

```sh
npm install
npm run status           # phase, milestone, next task, checks
npm run storybook        # http://localhost:6006, Start Here and Project Status
```

## How the repo works

- `progress.yaml` and `pipeline.yaml` are the sources for project status and the pipeline; `npm run progress` regenerates PROGRESS.md and the Storybook data from them.
- `npm run validate` checks both against their schemas, with errors that name the file, field, expected value, and fix.
- Decisions are recorded as ADRs in [docs/decisions](docs/decisions). Start with [ADR 002](docs/decisions/002-spec-first.md) (why spec-first), [ADR 003](docs/decisions/003-repo-structure.md) (repo structure), and for tokens, [ADR 004](docs/decisions/004-axis-model.md) (brand, theme, and density axes) and [ADR 008](docs/decisions/008-token-outputs.md) (outputs and units).
- Agents start at [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)
