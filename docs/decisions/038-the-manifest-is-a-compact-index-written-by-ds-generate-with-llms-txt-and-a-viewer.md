# ADR 038: The manifest is a compact index written by ds generate, with llms.txt at the repo root and a Storybook viewer

- Date: 2026-12-28
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-29, by Ben Averill, at the milestone 7 review)

## Context

The brief asks for a generated `manifest.json` listing every component with its props, variants, states, token bindings, accessibility notes, and usage guidance. It also asks for an `llms.txt` mapping the docs. It plans a `ds manifest` command, a manifest viewer under Storybook's Agents section, and a later MCP server backed by the manifest.

Everything the manifest needs was already generated, in files too large to hand an agent whole: 80 KB of docs data and 105 KB of resolved table for Button alone, and 184 KB of token values. No token has a description. `packages/figma/manifest.json` already names the Figma chunk order.

The owner approved `docs/proposals/m7-manifest.md` on 2026-12-28 with decisions 1 to 3 as written. Decision 4 changed: the manifest viewer is built in this task, not deferred.

## Decision

1. **A compact manifest.** `packages/manifest/manifest.json`, version 1, with its shape in `schema/manifest.schema.json`. A field is only ever added within a version. It holds:
   - **each component that has a React component:** props, parts, states, events, accessibility, usage, every token its rows bind, and links to its docs page, docs data, resolved table, and Storybook title. Its bindings are grouped by part property, each with the layers that set it in resolution order;
   - **the bindable tokens** (the semantic and shared tiers): type, tier, the axes they follow, their contrast pairs, and which components bind them. Values stay in `packages/tokens/explorer.json`;
   - **the icons:** each glyph and whether it mirrors;
   - **the playbooks:** each change type, its version bump, and a link into `playbooks.md`.

   It is built from the docs data `ds generate` has just made, so the spec is joined once. Today it is 42 KB: 20 KB for the 90 tokens and 14 KB for the two components.
2. **`llms.txt` at the repo root**, in the llmstxt.org format:
   - the name, then a one-line summary;
   - sections linking the component docs, the token and icon data, the rules, the playbooks, and the manifest.

   Paths are relative, so the file works on GitHub and in a clone. There is no `llms-full.txt`.
3. **Written by `ds generate`.** The `generate-manifest` stage is implemented under `ds generate`, so `ds sync`, the pre-commit check, and `ds generate --check` in CI cover it. There is no `ds manifest` command.
   - **Inputs:** the docs output, the token package, the icon package, and `pipeline.yaml`.
   - **DESIGN.md:** now its own planned stage and output, for m7-design-md.
   - **Scenarios:** the add-token and add-component scenarios no longer wait on m7-manifest.
4. **A viewer.** Storybook's Agents / Manifest page shows the manifest and `llms.txt`, and changes nothing:
   - its size and links;
   - each component's entry, with its props and its bindings by part property;
   - a searchable token table, filterable to the tokens no component binds;
   - the playbooks and icons;
   - the raw JSON an agent gets, for one component or the whole file.

## Alternatives considered

- **Every resolved row and token value in the manifest.** One file, but over 300 KB and growing with every permutation. Agents would load all of it to answer "which props does Button take".
- **`llms.txt` in `packages/docs/`.** Beside the files it lists, but not where llmstxt.org tells an agent to look.
- **A separate `ds manifest` command.** It would need its own CI step and `ds sync` step to do what `ds generate` already does for the docs.
- **Deferring the viewer to the Agents section with DESIGN.md.** The owner chose to build it now. It shows the agent's view of a component next to the human docs page, which makes gaps visible (such as the missing token descriptions).

## Consequences

- **One file to start from:** an agent, or the later MCP server, reads the manifest and follows its links for detail. `list_components`, `get_component`, and `get_usage_guidance` map onto it directly, and `search_tokens` onto its token list.
- **Spec changes reach the manifest:** any spec, token, icon, or scenario change rewrites it, and `ds generate --check` catches drift.
- **Some changes look wider than they are:** an ADR edit now shows the manifest as reachable in a change report, though the manifest carries no decisions, because the pipeline graph has the docs as its input.
- **Token descriptions stay a gap:** until tokens have descriptions, an agent picks one by its name, type, and what binds it. Writing them waits until the owner's stress test settles which tokens stay.
- **Follow-ups:** m7-design-md and m7-skills add to the Agents section. m7-versioned-docs, when Storybook is deployed, copies `llms.txt` to the site root.

## Links

- Proposal: `docs/proposals/m7-manifest.md`
- ADR 033 (component docs, the manifest's input), ADR 037 (playbooks), ADR 036 (the same "what binds each token" data, for the Styling page)
- Brief: Consuming agents, CLI, Storybook as Home Base
- Files: `generators/manifest/`, `cli/src/stages/generate-manifest.ts`, `schema/manifest.schema.json`, `packages/manifest/`, `llms.txt`, `storybook/blocks/manifest.tsx`, `storybook/pages/Agents/Manifest.mdx`
