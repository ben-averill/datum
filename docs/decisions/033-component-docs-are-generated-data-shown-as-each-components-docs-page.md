# ADR 033: Component docs are generated data, shown as each component's Storybook Docs page and written as Markdown

- Date: 2026-12-12
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-12, by Ben Averill, approving docs/proposals/m7-component-docs.md as written)

## Context

The brief asks for a docs page per component, generated from the spec: props, states, accessibility notes, and usage. The Components section is to show "generated docs, stories, resolved token tables, and accessibility test results". Each page shows its resolved tokens for every brand and theme. Agents read the docs through `manifest.json` and `llms.txt` (m7-manifest). Everything factual is generated; only judgment is hand-written.

Before this decision:
- Each component's Storybook Docs entry was Storybook's default autodocs page: the description, the Default story, the controls table, and the stories.
- The spec's anatomy, token layers, accessibility rules, and usage guidance appeared on no page.
- The facts were all in the repo already: the spec, its resolved table (`packages/specs/`), the token values (`packages/tokens/explorer.json`), and the Figma links (`figma.config.json`).

## Decision

1. **One page per component, in place of its Docs entry.** Each generated story file sets `parameters.docs.page` to the `ComponentDocs` block (`storybook/blocks/docs.tsx`), with the component's docs data. The page shows, in order:
   - the header (status, category, description, import line, and an example use);
   - the live example and its controls;
   - usage do and don't;
   - anatomy;
   - props and events;
   - states;
   - tokens: each layer's bindings, and a picker (each dimension, the state, and each axis) that shows what every part property resolves to;
   - accessibility, and what the tests check;
   - Figma;
   - decisions;
   - source;
   - the remaining stories.
   
   The block only displays.
2. **The data is committed.** `ds generate` writes `packages/docs/<name>.json` (shape: `generators/docs/types.ts`) and `packages/docs/<name>.md` for each spec that has a React component. The `generate-docs` stage writes them, and `ds generate --check` fails on drift.
   - The JSON joins the spec, every row of the resolved table, and each bound token's value in every permutation.
   - The Markdown is the same page without the live parts, for agents and for reading on GitHub.
   - The Figma link is read from `figma.config.json` by the block, not written into the data. `ds figma sync` writes that file after `ds generate` runs, so the docs would otherwise lag it by one generate.
3. **Decisions name their components.** An ADR may carry `- Components: button, icon` under its Status line, for the specs whose own design it shaped. Most ADRs use a component only as an example, so the line is set by hand, not inferred.
   - `ds validate` fails when a name is not a spec, or repeats.
   - A page lists the ADRs that name it, newest first, with their status.
   - This decision tagged 005, 009, 010, 011, 014, 019, 027, and 029.
4. **Accessibility shows what is checked, not a run's results.** The page lists:
   - the contract (pattern, role, name, keys, focus, announced states, and contrast);
   - the modes `npm run test-storybook` runs in, derived from the token axes as `storybook/vitest.config.ts` derives them;
   - the checks in each mode;
   - a link to CI's runs on main.

## Alternatives considered

- **A separate generated MDX page beside the Docs entry.** Two pages per component in the sidebar, and generated MDX is harder to type-check and test than a block reading data.
- **Generating the data into `storybook/.generated/`, gitignored.** No Markdown copy for agents or GitHub, and a pull request would not show what a spec change does to the docs.
- **A `decisions:` list in each spec.** The Decisions page planned for the brief's ADR log needs the link from the ADR's side. It would have to scan every spec, and a spec author would maintain links to documents written by others.
- **Committing test results.** A CI job would write to main after every merge, and the page would show one run's state. Until there are releases to stamp results on, a link to CI says more.
- **Storybook's default autodocs page with more blocks.** It cannot show anatomy, tokens, or decisions, because those are not in the component's TypeScript types.

## Consequences

- **The spec's judgment is finally visible.** Usage guidance, anatomy descriptions, and the accessibility contract each have a place on the page.
- **More changes regenerate the docs.** A token value, a spec, an ADR's title, status, or Components line all change `packages/docs/`. So an ADR edit that tags a component needs `npm run generate`, which CI's drift check enforces. `ds sync` runs it.
- **Button's JSON is about 130 KB**, mostly its 36 rows with their bindings. That is fine for Storybook to bundle. If components grow much larger, the rows can reference `packages/specs/` instead.
- **Storybook's own Controls panel** shows two contrast failures in the dark theme (its boolean toggles). Axe finds none in the page's own content. The docs page is not a story, so `npm run test-storybook` does not check it.
- **Follow-ups:**
  - m7-manifest points `llms.txt` at `packages/docs/*.md`.
  - The Decisions page reads the same Components line.
  - Long-form guidance in `specs/<name>/<name>.mdx` gets a Guidance section once a component needs one.
  - Versioned docs come with releases.

## Industry practice

- **Storybook's documented route.** The `docs.page` parameter replaces autodocs per component, and Storybook's own blocks (Primary, Controls, Stories) place the live parts.
- **Spectacular (Nathan Curtis)** generates a Storybook folder per component from its spec: autodocs over generated stories, plus views of the authored API and variants. To hand-edit a page, it copies the page into overrides, where it can drift. Datum keeps judgment in the spec instead, so no page is ever forked.
- **Docs as data for agents.** `llms.txt` and Markdown copies of docs pages are a common way to make a docs site readable by agents. Datum writes the Markdown from the same data as the page, so the two cannot disagree.

## Links

- [Proposal: generated component docs](../proposals/m7-component-docs.md)
- [ADR 021](021-generated-stories-show-every-combination-under-a-toolbar.md): the generated stories this page sits over
- [ADR 022](022-every-story-is-an-accessibility-test-checked-against-its-spec.md): the accessibility tests the page describes
- [Product brief, Documentation Strategy](../product-brief.md)
- `generators/docs/`, `cli/src/stages/generate-docs.ts`, `cli/src/lib/adrs.ts`, `storybook/blocks/docs.tsx`, `cli/test/docs.test.ts`
