# Datum

A small, unbranded design system built around a single source of truth. Component specs (YAML) and design tokens (DTCG JSON) are the only places changes are authored; Figma components, React components, Storybook stories, and docs are generated from them.

Status: milestone 3 of 7 (spec schema), in owner review. See [PROGRESS.md](PROGRESS.md) for where things stand, or run Storybook for the Start Here page.

## Getting started

Requires Node 26 (see `.nvmrc`); Node 22.16 or later also works.

```sh
npm install
npm run status           # phase, milestone, next task, checks
npm run build            # validate and write packages/tokens/, packages/icons/, and packages/specs/
npm run generate         # validate and write packages/react/, the React components
npm run storybook        # http://localhost:6006: Start Here, Project Status, Foundations, Components
```

## How the repo works

- `progress.yaml` and `pipeline.yaml` are the sources for project status and the pipeline; `npm run progress` regenerates PROGRESS.md and the Storybook data from them.
- `tokens/` holds the DTCG token source and its resolver document (brand, theme, and density axes). `npm run build` writes `packages/tokens/`: CSS custom properties, a TypeScript map, a Figma variable payload, Swift, and the data for the Storybook token explorer. See [tokens/AGENTS.md](tokens/AGENTS.md).
- `icons/icons.yaml` is the curated Lucide icon set; `npm run ds -- icon add <name>` grows it, and `npm run build` writes `packages/icons/`.
- `specs/` holds one YAML spec per component (Icon and Button today). `npm run build` expands each into its resolved table in `packages/specs/`, and `npm run generate` writes its React component to `packages/react/` once it has a template in `generators/react/` (Icon and Button today). See [specs/AGENTS.md](specs/AGENTS.md).
- `npm run validate` checks `progress.yaml`, `pipeline.yaml`, the tokens, the icon set, and the specs, with errors that name the file, field, expected value, and fix.
- Decisions are recorded as ADRs in [docs/decisions](docs/decisions). Start with [ADR 002](docs/decisions/002-spec-first.md) (why spec-first), [ADR 003](docs/decisions/003-repo-structure.md) (repo structure), and for tokens, [ADR 004](docs/decisions/004-axis-model.md) (brand, theme, and density axes) [ADR 008](docs/decisions/008-token-outputs.md) (outputs and units), and for specs, [ADR 012](docs/decisions/012-layered-bindings-in-a-fixed-order.md) (layered bindings) and [ADR 014](docs/decisions/014-only-props-cross-a-component-boundary.md) (props across boundaries).
- Agents start at [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)
