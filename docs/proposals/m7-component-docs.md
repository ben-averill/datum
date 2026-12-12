# Proposal: generated component docs

- Date: 2026-12-12
- Status: Accepted (2026-12-12, by Ben Averill, all four decisions as written). Built in m7-docs; ADR 033.
- Covers: what each component's docs page shows, where it lives in Storybook, the data it reads and what is committed, how decisions are linked to components, and what waits until later

The brief asks for "a documentation page per component from the spec (props table, states, accessibility notes, usage)". The Components section should show "generated docs, stories, resolved token tables, and accessibility test results". Everything factual is generated, and only judgment is hand-written. Each page shows "its resolved tokens for every brand and theme combination". Agents read the same docs through `manifest.json` and `llms.txt` (m7-manifest).

## What exists today

- **Each component has a Storybook Docs entry, but it says little.** The stories set `tags: ['autodocs']`, so Storybook's default page shows the description, the Default story, the controls table (from the spec's props), and every story. It does not show anatomy, tokens, accessibility, usage, or decisions.
- **The data is all there.** The spec holds anatomy, props, states, token layers, behavior, accessibility, and usage. `packages/specs/<name>.json` holds every combination, with each property resolved to a token. `packages/tokens/explorer.json` holds each token's value in every brand, theme, and density. `figma.config.json` holds each component's Figma URL.
- **The spec's usage guidance is shown nowhere.** That covers Button's do and don't lists, and Icon's.

## What others do

- **Spectacular (Nathan Curtis).** It gives each component a Storybook folder. The React view is autodocs over its generated stories. The API and Variants views show the authored spec, and the Testing views show reports when they exist. It has no anatomy, styling, accessibility, or usage sections, and no Markdown copy for agents. Generated pages are rewritten on every run. To take control of a page, you copy it into `content-overrides/` at the same path; the copy then reads live data and can drift.
- **Storybook's own route.** A `docs.page` parameter replaces the autodocs page, for one component or all of them, with any React component. It can still place the stories and the controls table with Storybook's blocks.

## Proposal

### 1. One page per component: its Docs entry, replaced

The generated stories file sets `parameters.docs.page` to a `ComponentDocs` block in `storybook/blocks/`, so each component's existing Docs entry becomes the full page (Components / Actions / Button / Docs). Its stories stay under it, as now. The block only displays; it computes nothing.

Sections, top to bottom:

```text
Button                                         draft · Actions
Starts an action, such as saving a form ...    import { Button } from '@datum/react'
[ live example, with controls ]
Usage         do / don't, from the spec
Anatomy       each part: what it is, the component it places, when it shows
Props         name, type, default, required (or required with), description
States        the states, and the Combinations story
Tokens        each part's bindings by layer (base, variant, state); a brand, theme,
              and density picker shows every row's resolved values
Accessibility APG pattern, role, accessible name, keyboard, focus, announced states,
              contrast targets; what the tests check, and on which axes
Figma         the component set in the Datum file, and its Code Connect snippet
Decisions     the ADRs that shaped it
Source        the spec, the React files, the resolved table
```

### 2. Data: one docs file per component, committed, plus Markdown for agents

- `ds generate` writes `packages/docs/<name>.json`: everything the page shows, already joined (spec, resolved rows, token values per axis, Figma URL, ADR titles). It is committed and checked by `ds generate --check`, like `packages/specs/`. The `generate-docs` stage in `pipeline.yaml` becomes implemented.
- It also writes `packages/docs/<name>.md`: the same page as Markdown, without the live parts. It is for agents (m7-manifest's `llms.txt` will point at these), for reading on GitHub, and later for versioned docs. A docs page is then a file in the repo, not only something Storybook draws.

### 3. Decisions: ADRs name the components they shape

An ADR gains an optional header line, `- Components: button, icon`. `ds validate` checks that each name is a spec. A component's page lists the ADRs that name it, newest first. Decisions about every component (the generators, the token tiers) are not repeated on every page: the page links to the decision log instead. Tagging is a judgment, so it is done by hand, not inferred: 24 of the 32 ADRs mention Button or Icon, mostly as an example. In this task I would tag only the ADRs whose decision shaped a component's own spec, such as 009 to 011 for Icon, and 005, 020, and 029 for Button.

The brief's Decisions page (the ADR log "with links to related specs") will read the same line.

### 4. Accessibility results: what is tested, not a run's results

Test results are not in the repo: they come from a run of `test-storybook` in CI. The page shows what is checked:
- the contract (role, name, keyboard, focus, announced states);
- the matrix it runs on: each brand and theme, right to left, compact, with axe-core on each story;
- a link to CI's latest run on main.

Committing results would mean a CI job writing to main after every merge. I'd rather not, until there is a release to stamp them on.

### 5. Later, not now

- **Long-form MDX beside a spec** (`specs/<name>/<name>.mdx`, which the brief allows for long guidance). Neither component needs one yet. The page gets a Guidance section the first time one exists.
- **Versioned docs.** Per release, once there are releases (the versioning task in this milestone).
- **The Components overview.** It stays as it is, a grid by category, and links to each page.

## Decisions for the owner

1. **Replace each component's Docs entry with the generated page** (1), rather than adding a separate MDX page beside it.
2. **Commit `packages/docs/`, both JSON and Markdown** (2). The alternative is generating into `storybook/.generated/` (gitignored), which drops the Markdown copy for agents.
3. **Link decisions with a `Components:` line in each ADR** (3). The alternative is a `decisions:` list in each spec, which the Decisions page could not read back without scanning every spec.
4. **Show what the accessibility tests check, not a run's results** (4).

## If you approve

- m7-docs builds the `ComponentDocs` block, the docs generator (JSON and Markdown) with snapshot tests, the ADR `Components:` line with its check and the existing ADRs tagged, the `generate-docs` stage, and an ADR.
- It does not change any spec or React template, so the spec and accessibility reviewers don't apply.
- The brief: the docs generator line and the Documentation Strategy section name `packages/docs/`.

## Sources

- Spectacular's Storybook, component views, and overrides: https://spectacular.systems/storybook/, https://spectacular.systems/storybook/components/, https://spectacular.systems/storybook/customization/
- Storybook autodocs and the `docs.page` parameter: https://storybook.js.org/docs/writing-docs/autodocs, https://storybook.js.org/docs/api/parameters
