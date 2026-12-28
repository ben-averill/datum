# Proposal: manifest.json and llms.txt

- Date: 2026-12-28
- Status: Accepted (2026-12-28, by Ben Averill: decisions 1 to 3 as written; decision 4 changed, so the manifest viewer is built in this task). Built in m7-manifest; ADR 038.
- Covers: what the manifest holds and leaves out, where it and `llms.txt` live, which command writes them, and whether the Agents section's manifest viewer comes with them

The brief asks for "a generated manifest (manifest.json) listing every component with its props, variants, states, token bindings, accessibility notes, and usage guidance". It also asks for "an llms.txt file mapping the docs". The manifest is what a later MCP server reads (`list_components`, `get_component`, `search_tokens`, `get_usage_guidance`). The CLI plan names a `ds manifest` command, and the Storybook plan lists a "manifest viewer" under Agents.

## What exists today

- **Everything the manifest needs is already generated, in pieces too large to hand an agent whole:**

  | File | Size | What it holds |
  | --- | --- | --- |
  | `packages/docs/<name>.json` | 80 KB for Button | Every resolved row and permutation |
  | `packages/docs/<name>.md` | 12 KB for Button | The same page, readable |
  | `packages/specs/<name>.json` | 105 KB for Button | The resolved table |
  | `packages/tokens/explorer.json` | 184 KB | 226 tokens, with values in all 8 permutations |
  | `packages/docs/playbooks.md` | 3 KB | The change playbooks (ADR 037), once PR 71 merges |

- **The tokens carry no descriptions:** not one `$description` in `tokens/`. An agent choosing a token has its name, type, tier, and value, and nothing about when to use it.
- **A name is taken:** `packages/figma/manifest.json` already exists. It is the chunk order `ds figma sync` reads.
- **The pipeline already has a slot:** `pipeline.yaml` has a planned `generate-manifest` stage (command `ds manifest`) and its output. Two scenarios wait for it (add a token, add a component).

## What others do

From Kaelig's State of AI in Design Systems survey (July 2026) and llmstxt.org:
- **llms.txt** (llmstxt.org):
  - required: an H1 with the project's name;
  - then a blockquote summary, and H2 sections, each a list of `[name](url): notes` links;
  - a page's Markdown copy sits at the same path with `.md`;
  - the file sits at the root of what it covers.
- **Atlassian:** ships `llms.txt` with topic files (components, tokens, accessibility) and a DESIGN.md, plus a hosted MCP. The survey shows no component manifest.
- **Ant Design:** ships `llms.txt`, a 2 MB `llms-full.txt`, a Markdown file per component, and an MCP whose tools return props, tokens, and changelogs, with snapshots pinned per minor version.
- **Astryx (Meta):** `astryx manifest --json` describes the whole system in 23 KB. Responses are wrapped as `{apiVersion, type, data}`, and props come as name, type, default, and required. Its `llms.txt` points agents at the CLI.
- **Carbon:** `llms.txt` and a hosted MCP for searching docs and code.

The common thread is a small index that says what exists and where the detail lives, not one file holding everything.

## Proposal

### 1. The manifest: one compact index, with links to the detail

Written to `packages/manifest/manifest.json`, with its shape in `schema/manifest.schema.json` and a `version` field, so the later MCP server can rely on it. It holds:

- **`components`:** one entry per component with a React component. Each entry has:
  - name, title, description, status, category, and import;
  - props: type, values, default, required, and description;
  - parts, and which are other components;
  - states and events;
  - accessibility: pattern, role, the prop that names it, keys, focus, and announced states;
  - usage: do and don't;
  - token bindings: each part property and the tokens it takes across the layers (for example, `container.background`: `color.action.{emphasis}.background`, then the hover and pressed overrides), without every resolved row;
  - links: its docs page (`packages/docs/<name>.md`), its resolved table, and its Storybook page.
- **`tokens`:** the tokens a spec may bind (the semantic and shared tiers), each with:
  - type and tier;
  - whether its value follows brand, theme, or density;
  - its contrast pairs;
  - which components bind it.

  Values stay in `explorer.json`, which the entry links to: an agent picks a token by meaning and use, not by its hex.
- **`icons`:** each glyph name and whether it mirrors right to left.
- **`playbooks`:** each change type, with its version bump and a link into `playbooks.md`.

For today's two components I estimate it at about 25 KB. It grows with components, not with permutations.

### 2. llms.txt at the repo root, pointing at the Markdown that exists

`llms.txt` is generated at the repo root, beside `AGENTS.md`, so an agent reading the repository finds it where llmstxt.org says to look. It has:
- a summary;
- **Components:** each component's docs page, with its description as the note;
- **Tokens:** the token rules and the explorer data;
- **Changing the system:** the playbooks, AGENTS.md, and the decision log;
- **Machine-readable:** the manifest.

Paths are relative, so the file works on GitHub and in a clone. When Storybook is deployed (later, with versioned docs), its build copies the file to the site root. No `llms-full.txt` yet: today's Markdown docs total about 20 KB, so an agent can read the files `llms.txt` lists.

### 3. Written by `ds generate`, not a new `ds manifest` command

- **The command:** the `generate-manifest` stage becomes implemented under `ds generate`, like the docs, so `ds sync`, the pre-commit check, and `ds generate --check` in CI cover it with no new step. The brief's `ds manifest` line changes to say so.
- **The stage's inputs:** specs, resolved tables, tokens, icons, and `pipeline.yaml`. The two scenarios stop waiting on m7-manifest, and their last playbook steps are rewritten.
- **The Figma file:** `packages/figma/manifest.json` keeps its name, so `ds figma sync` and the existing Figma file are unaffected. The new package's `GENERATED.md` notes the difference.

### 4. The manifest viewer waits for the Agents section

The brief's Agents section lists a manifest viewer beside DESIGN.md and skills (m7-design-md, m7-skills). This task builds no page: a viewer for a file this young would mostly repeat the component docs pages. It comes with DESIGN.md, when the Agents section has more than the authoring log to show.

## Decisions for the owner

1. **A compact manifest of components, bindable tokens, icons, and playbooks, linking to the large files** (1). The alternative puts every resolved row and token value in it: one file, but over 300 KB and growing with every permutation.
2. **`llms.txt` at the repo root, with no `llms-full.txt` for now** (2). The alternative puts it in `packages/docs/`, beside the files it lists, where an agent is less likely to look for it.
3. **Write both from `ds generate`, with no `ds manifest` command** (3). The alternative keeps the brief's separate command, which needs its own CI step and `ds sync` step for the same result.
4. **No manifest viewer in this task** (4). The alternative is a Storybook page under Agents that browses the manifest.

Token descriptions are a gap the manifest shows and does not fix. Writing them is authoring work best done after your stress test settles which tokens stay. Until then, the manifest's `boundBy` field (which components bind each token) is the only hint of each token's use.

## If you approve

- **Generation:** `generators/manifest/` writes `packages/manifest/manifest.json` and `llms.txt`; `schema/manifest.schema.json` defines the manifest's shape.
- **Tests:** snapshot tests from the sample project, and a test that every link in both files resolves.
- **Pipeline:** `pipeline.yaml`'s `generate-manifest` stage and its output become implemented, under `ds generate`, with their edges. The scenarios no longer wait on m7-manifest.
- **Docs:** AGENTS.md's table and commands, and the brief's CLI and agent sections, are updated.
- **ADR:** an ADR records the decisions. m7-manifest is then done, and m7-design-md is next.

## Sources

- Kaelig, State of AI in Design Systems (July 2026): https://github.com/kaelig/state-of-ai-in-design-systems
- llms.txt: https://llmstxt.org
