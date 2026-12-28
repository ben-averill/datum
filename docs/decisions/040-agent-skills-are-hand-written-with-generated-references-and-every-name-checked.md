# ADR 040: Agent skills are hand-written, with generated references, and every name they use is checked

- Date: 2026-12-28
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-28, Ben Averill); amended by ADR 041: skills install from the repository at a release, since npm is out of scope for v1
- Components: button, icon

## Context

The brief asks for "Published agent skills: packaged instructions for building with the system, such as composing a form or choosing the right button emphasis, distributed alongside the package." They are for people building with Datum. The contributor skill (`.claude/skills/write-adr`) and the reviewer subagents (ADR 027) are for people building Datum, and stay apart.

- **Facts:** every fact a skill needs is already generated:
  - each component's docs page;
  - the manifest and `llms.txt` (ADR 038);
  - each brand's DESIGN.md (ADR 039).
- **Judgment:** only the specs' `usage` lists hold it, per component. Nothing says how to set Datum up, or how to choose among options.
- **Components:** two exist, Button and Icon, and no form field.
- **What others ship (Kaelig's State of AI in Design Systems survey, July 2026):**
  - 18 of 21 systems ship agent skills;
  - 12 of those install with `npx skills add <owner>/<repo>`;
  - all use the open Agent Skills format: a folder per skill with `SKILL.md`, front matter limited to `name` (matching the folder) and `description` (at most 1,024 characters) plus a few optional fields, and detail in `references/`.
- **Curtis:** his November 2026 post argues an agent's every answer should be a lookup, not a guess. A skill that restates facts drifts from them.

The owner approved `docs/proposals/m7-skills.md` as written on 2026-12-28.

## Decision

1. **The Agent Skills format.** Each skill is `skills/<name>/SKILL.md`, usable by any agent that reads skills. `ds validate` checks the front matter against the format's rules:
   - the name, 1 to 64 lowercase letters, digits, and single hyphens, matching the folder;
   - the description, 1 to 1,024 characters;
   - no fields beyond the format's own.
   The format's Python validator is not added.
2. **Hand-written instructions, generated references.** The SKILL.md holds the procedure and the judgment, and links the files it looks facts up in under `references/`: a component's page (`button.md`), `DESIGN.md`, or `manifest.json`. `ds generate` copies each linked file into `skills/<name>/references/`, with a `GENERATED.md`. Links between copied files stay local; any other link points at the file in the repository, from `package.json`'s `repository`. The links drive what is copied, so a skill carries only what it uses.
3. **Every name is checked.** `ds validate` (stage `validate-skills`) reads each SKILL.md, inline code and fenced blocks alike, and fails on:
   - a component tag (`<Button>`) that is not a Datum component;
   - a prop it does not declare, written as React writes it (`iconLeading`);
   - an enum value it does not list;
   - a glyph outside the icon set;
   - a boolean written as a string;
   - a token path or CSS variable that is not a bindable (semantic or shared) token;
   - a `references/` link to a file `ds generate` does not write, a link leaving the skill folder, or one to a file that is missing;
   - an `npm` command that does not run, by the playbook check (ADR 037).
   Each error names the file, line, field, and fix.
4. **Three skills to start:**
   - `datum-setup`: the two stylesheets in order, the brand, theme, and density attributes, the app's own CSS from bindable tokens, and DESIGN.md;
   - `datum-buttons`: button or link, emphasis, label, size, icons, loading or disabled, submit, and `onPress`;
   - `datum-review`: a consumer's UI against usage, the accessibility contracts, and DESIGN.md's rules, with must, should, and consider findings.
   Composing a form waits for an input component. The add-component playbook now says to update or add a skill.
5. **Install and display.**
   - `npx skills add ben-averill/datum` installs them.
   - `llms.txt` lists them, and the manifest's new `skills` array (name, description, link) holds them.
   - Storybook's Agents / Skills page shows each skill's description, references, and rendered instructions.

## Alternatives considered

- **The format's own validator (`skills-ref`).** It is a Python tool, outside the core stack, and it checks only the front matter rules `ds validate` now holds.
- **A fully generated `packages/skills/`, from sources elsewhere.** It keeps sources and outputs in separate trees, but `npx skills add` looks in `skills/`, and the generated part is only the references.
- **Front matter checks only.** A renamed prop or removed token would leave a skill teaching code that no longer compiles, found only by a reader.
- **Skills that restate facts.** They are shorter to read, but they drift. The references carry the facts and stay current.
- **One umbrella `datum` skill, as Ant Design ships.** Its description would have to match every task, and agents choose skills by description.

## Consequences

- **Agents in other projects:** an agent in another project gets Datum's setup, its button judgment, and a review checklist. Each looks facts up in references that are as current as the last `ds generate`.
- **Drift:** a spec or token change that breaks a skill fails `ds validate`. A change that only moves a fact rewrites the references, and `ds generate --check` catches a stale copy.
- **Folder layout:** a source folder, `skills/`, holds generated `references/` folders, marked by `GENERATED.md` and listed in the `out-skills` stage. A new skill with references adds its folder to that stage's paths.
- **Duplication:** the references duplicate generated files (up to about 73 KB per skill). That is the price of a skill that works on its own.
- **Not yet published to npm:** the token stylesheet's package path in `datum-setup` is written generically until m7-versioning publishes the packages. That task adds the skills to the package and fixes the path.
- **Follow-up:** a form skill with the first input component.

## Links

- Proposal: `docs/proposals/m7-skills.md`
- ADR 027 (contributor reviewers), ADR 037 (the command check), ADR 038 (manifest and llms.txt), ADR 039 (DESIGN.md)
- Brief: Portable Context and Skills
- Format: https://agentskills.io/specification
- Survey: https://github.com/kaelig/state-of-ai-in-design-systems
- Files: `skills/`, `cli/src/lib/skills.ts`, `cli/src/stages/validate-skills.ts`, `cli/src/stages/generate-skills.ts`, `storybook/blocks/skills.tsx`, `storybook/pages/Agents/Skills.mdx`, `cli/test/skills.test.ts`
