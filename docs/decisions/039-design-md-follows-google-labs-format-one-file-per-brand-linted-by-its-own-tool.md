# ADR 039: DESIGN.md follows Google Labs' design.md format, one file per brand, linted by the format's own tool

- Date: 2026-12-28
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-29, by Ben Averill, at the milestone 7 review)

## Context

The brief asks for DESIGN.md: "a portable, generated file giving agents the system's design context (principles, token overview, component inventory, key rules), so it can be dropped into any project that uses the system". It names Atlassian's DESIGN.md as the model. ADR 038 split DESIGN.md into its own planned stage.

**The format.** Google Labs publishes design.md, an alpha format "for describing a visual identity to coding agents":
- YAML front matter holds the tokens and component recipes, with `{colors.primary}` references;
- Markdown sections follow in a fixed order;
- `@google/design.md` lints a file and exports it.

Atlassian's DESIGN.md and Ant Design's design.md both follow the format, adding sections of their own.

**Datum's constraints.**
- Datum has two brands, two themes, and two densities, and a project picks one brand.
- Brand, style, and voice are undecided.
- On 2026-12-28 the owner said they may use Datum as a testbed for trying design system pipelines and architectures, close to a template for new systems. So those sections may never be decided for Datum itself.

**What the brief's influences say.** None of them has written about DESIGN.md:
- Nathan Curtis's November 2026 post argues that an agent's every answer should be "a lookup", in the specs, the foundations data, or the analyses, rather than a guess;
- Brad Frost's December 2025 writing treats documentation as the interface agents depend on.

The owner approved `docs/proposals/m7-design-md.md` on 2026-12-28, all five decisions, including the dev dependency.

## Decision

1. **Google Labs' format, version alpha.**
   - **Front matter:** generated from the token data:
     - `colors`: the semantic colors, named by their path, in `light` and `dark` groups, with `primary` referencing the primary action background;
     - `typography`: each composite;
     - `rounded`: including a `control` group;
     - `spacing`: including `control` and `icon` groups;
     - `omitted`: motion, with its reason.
   - **Component recipes:** generated from the resolved rows: one per variant at the default size (`button-primary`), one per state holding only what differs from rest (`button-primary-hover`), and one per size (`button-sm`). Each recipe property is a reference into the front matter, so a recipe and the palette cannot disagree.
   - **Body:** the format's sections in order, then Datum's own: Accessibility, Icons, and Axes.
   - **Rules:** written as MUST and SHOULD, from what `ds validate` enforces, plus each component's usage do and don't lists.
2. **One file per brand.** `ds generate` writes `packages/design/<brand>/DESIGN.md` for each brand, at the default density. `DESIGN.md` at the repo root is the resolver's default brand. Links in each file are relative to it, as plain Markdown links. The format's `@` references cannot leave the file's own folder, so they are not used.
3. **Judgment sections are template defaults.** Overview says Datum is built to be forked and that every value is a placeholder, and it names what carries over: the tiers, the axes, and the rules. Brand and style, and Voice, say no choice has been made. A fork that makes one writes it in the sources. That source file is future work, not part of this task.
4. **Linted with `@google/design.md` 0.5.0** (Apache 2.0), a dev dependency the owner approved.
   - `ds generate` lints each file, and `ds generate --check` in CI does too.
   - Any error fails, and so does any warning outside two accepted kinds:
     - contrast on a `-disabled` recipe, which WCAG 2.2 exempts, as `ds validate` does;
     - colors no recipe references, since the palette lists every role and the recipes cover only today's components.
5. **Agents / DESIGN.md in Storybook.** The page shows each brand's file:
   - the front matter, as YAML;
   - the body, rendered with Storybook's own `Markdown` block, with repository links shown as paths;
   - the raw file.

## Alternatives considered

- **A free-form Markdown file in Atlassian's spirit.** No linter or exporter could read it, and nothing would catch a broken token reference.
- **One file covering both brands.** The format's front matter holds one identity, so the second brand would live only in prose.
- **A source file for brand prose now.** It would hold placeholder prose that a fork replaces anyway. The owner's template direction makes the plain statement more useful.
- **Our own schema instead of the linter.** It would copy an alpha format by hand and drift as the format changes. The linter also checks references and contrast.
- **Recipes with literal values.** Simpler, but a recipe could then disagree with the palette, and the linter could not trace which colors a component uses.

## Consequences

- **Agents get the design context in a known format:** an agent, or a tool that reads design.md (export to DTCG or Tailwind, `diff`), can use Datum's files without knowing Datum's own structure.
- **Token changes reach DESIGN.md:** a token value or spec change rewrites the DESIGN.md files, and `ds generate --check` catches drift and format breaks.
- **The format is alpha:** a new linter release may change what it accepts. The dependency is pinned at 0.5.0, so upgrading is a deliberate change.
- **Unused colors stay visible:** the orphaned-color warning is accepted for now, but it is the same signal as the unused tokens on Architecture / Styling. It can shrink as the stress test trims tokens, or as more components bind them.
- **Recipes use light values:** recipes reference the light colors, and the dark values sit beside them under `colors.dark`. A fork that ships dark first could flip that.
- **The pipeline is fully built:** no planned stage remains in `pipeline.yaml`. The tests that used a planned stage now insert their own.
- **Follow-up:** a source file for brand, style, and voice, when a fork or the owner decides them.

## Links

- Proposal: `docs/proposals/m7-design-md.md`
- ADR 038 (the manifest, an input), ADR 033 (component docs), ADR 023 and ADR 027 (accessibility checks the rules restate)
- Brief: Portable Context and Skills, Storybook as Home Base
- Format: https://github.com/google-labs-code/design.md
- Files: `generators/design-md/`, `cli/src/stages/generate-design-md.ts`, `packages/design/`, `DESIGN.md`, `storybook/blocks/design-md.tsx`, `storybook/pages/Agents/DesignMd.mdx`
