# Proposal: published agent skills

- Date: 2026-12-28
- Status: Accepted as written (ADR 040), 2026-12-28
- Covers: which format Datum's skills follow, where their sources and outputs live, which skills ship first, how they are kept true to the system, and how people install and see them

The brief asks for "Published agent skills: packaged instructions for building with the system, such as composing a form or choosing the right button emphasis, distributed alongside the package." These are skills for people building with Datum, not for the people building Datum. The contributor skill (`.claude/skills/write-adr`) and the two reviewer subagents (ADR 027) stay where they are.

## What exists today

- **Facts:** every fact a skill would need is already generated:
  - each component's API, rows, accessibility contract, and usage lists (`packages/docs/<name>.md`);
  - the compact index (`packages/manifest/manifest.json`) and its map (`llms.txt`, ADR 038);
  - each brand's values, recipes, and rules (`DESIGN.md`, ADR 039).
- **Judgment:** the specs' `usage` lists hold it per component, such as "one primary button per view". No source says how to choose among components, or how to set Datum up in a project.
- **Components:** two exist, Button and Icon. No form field exists yet, so "composing a form" cannot be written honestly.
- **Package:** `@datum/react` is private. Publishing it is m7-versioning, next on the list.

## What others do

From Kaelig's State of AI in Design Systems survey (July 2026, 21 systems):
- **How many ship them:** 18 of the 21 ship official agent skills.
- **How they install:** 12 of those 18 document `npx skills add <owner>/<repo>`, which reads the skill folders from a GitHub repository. Two serve skills from a `.well-known` endpoint.
- **Examples:**
  - **Ant Design** ships one consumer skill, `antd`. Its loop is "query before writing, then lint", across 12 scenarios, through its own CLI.
  - **Carbon** ships `carbon-builder`, a SKILL.md with 12 reference files (query protocols, framework rules, accessibility rules, common pitfalls).
  - **Atlassian** generates its skills from the same content as its `llms.txt`.

All of them use the Agent Skills open standard:
- **Folder:** one folder per skill, holding `SKILL.md`, plus optional `references/`, `scripts/`, and `assets/` folders.
- **Front matter:**
  - `name`: 1 to 64 characters, lowercase letters, digits, and hyphens, matching the folder name;
  - `description`: up to 1,024 characters, saying what the skill does and when to use it.
- **Size:** the body loads only when the skill is used. It should stay under about 500 lines, with detail in reference files one level deep.

Nathan Curtis's November 2026 post argues that every answer an agent gives should be a lookup in the specs, the foundation data, or the analyses, not a guess. A skill that copies facts into prose drifts from them.

## Proposal

### 1. Follow the Agent Skills standard

- **Format:** each skill is a folder with `SKILL.md` and its front matter, so any agent that reads skills can use it, not only Claude Code.
- **Check:** `ds validate` checks the front matter against the standard's rules: the name, its match with the folder, and the description's length.
- **No new dependency:** the standard's own validator, `skills-ref`, is a Python tool outside the core stack, and its checks are a few rules that `ds validate` can hold.

### 2. Hand-written instructions, generated references

- **Instructions (source):** `skills/<name>/SKILL.md`, written by hand. It holds the procedure and the judgment: what to look up, in what order, and how to decide.
- **Facts (generated):** `ds generate` writes `skills/<name>/references/` with the generated files the skill uses:
  - the component docs it names;
  - the default DESIGN.md;
  - the manifest.

  An installed skill is then self-contained and as current as the last `ds generate`. A `GENERATED.md` marks the folder, as for the root `DESIGN.md`.
- **Why `skills/` at the root:** `npx skills add` looks there.
- **The tradeoff:** a source folder holds a generated subfolder. The alternative is a fully generated `packages/skills/`, written from sources in another folder. That keeps the split clean, but it needs checking that `npx skills add` finds skills there.

### 3. Every name a skill uses is checked

`ds validate` reads each SKILL.md and fails on a name the system does not have:
- **Components and props:** a component, prop, or prop value written in a code span, such as `<Button emphasis="secondary">`, must be in the manifest.
- **Tokens:** a token path written in a code span, such as `color.action.primary.background`, must be bindable.
- **Links:** a relative link must exist in the skill folder.
- **Commands:** a `ds` command must be a real one, the same check the playbooks have (ADR 037).

A renamed prop or removed token then fails CI until the skill changes. Each error names the file, line, and fix, like the other checks.

### 4. Three skills to start

Each is small, and each looks facts up in its references instead of restating them:
- **`datum-setup`:** install the package, import `styles.css`, set `data-brand`, `data-theme`, and `data-density` (and nest them), use the right icon, and choose the DESIGN.md for the brand in use.
- **`datum-buttons`:** the brief's example. When it is a button and when it is a link, then primary or secondary (one primary per view), size, loading versus disabled, icons and labels, and submit. It draws on Button's usage lists and its accessibility contract.
- **`datum-review`:** review a consumer's UI built with Datum against each component's usage lists, its accessibility contract, and DESIGN.md's rules. Findings come as must, should, or consider, each with a fix. This is the consumer version of the reviewers, as ADR 027 suggested.

"Composing a form" waits for an input component and is added with it. The add-component playbook gets a step: update the skills, or add one.

### 5. Installed from the repository, shown in Storybook

- **Install:** `npx skills add ben-averill/datum` installs them, the path 12 of the 18 systems use. m7-versioning adds them to the published package as well.
- **Links:** `llms.txt` and the manifest link each skill.
- **Storybook:** an Agents / Skills page lists each skill, with its description, the references it ships, and its rendered SKILL.md, beside Agents / Manifest and Agents / DESIGN.md.

## Decisions for the owner

1. **Follow the Agent Skills standard, checked by `ds validate`** (1). The alternative is the standard's Python validator, a dependency outside the core stack.
2. **Hand-written `skills/<name>/SKILL.md` with generated `references/`** (2). The alternative is a fully generated `packages/skills/`, written from sources elsewhere.
3. **Check every name a skill uses** (3). The alternative checks only the front matter and leaves drift to review.
4. **Start with `datum-setup`, `datum-buttons`, and `datum-review`** (4). The alternative is one umbrella `datum` skill, as Ant Design ships.
5. **Install with `npx skills add`, plus an Agents / Skills page** (5). The alternative shows the skills only as files in the repository.

## If you approve

- **Generation:** `ds generate` writes each skill's references.
- **Pipeline:** a `generate-skills` stage and its output in `pipeline.yaml`.
- **Checks:** the skill checks in `ds validate`, with tests for each kind of error, and a snapshot from the sample project.
- **Skills:** the three SKILL.md files.
- **Links:** `llms.txt` and the manifest link them.
- **Storybook:** the Agents / Skills page.
- **Docs:**
  - AGENTS.md, with a `skills/` row and the line between contributor and consumer skills;
  - the add-component playbook step;
  - the brief.
- **ADR:** an ADR records the decisions. m7-skills is then done, and m7-versioning is next.

## Sources

- Kaelig, State of AI in Design Systems: https://github.com/kaelig/state-of-ai-in-design-systems, and its skill distribution page: https://state-of-ai-in-design-systems.netlify.app/questions/agent-skill-distribution.md
- Agent Skills specification: https://agentskills.io/specification
- Ant Design's skill: https://github.com/ant-design/ant-design-cli (skills/antd/SKILL.md)
- Nathan Curtis, A Spec-first Component Authoring Harness: https://nathanacurtis.substack.com/p/a-spec-first-component-authoring
