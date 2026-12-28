# Proposal: a generated DESIGN.md

- Date: 2026-12-28
- Status: Accepted (ADR 039), 2026-12-28. Decision 3 as built: the judgment sections call themselves template defaults, since the owner may fork Datum to try other pipelines and architectures.
- Covers: which DESIGN.md format Datum follows, how three brand-and-theme axes fit a single-identity format, where the judgment sections come from while branding is undecided, how it is checked, and where people see it

The brief asks for "DESIGN.md: a portable, generated file giving agents the system's design context (principles, token overview, component inventory, key rules), so it can be dropped into any project that uses the system. Modeled on Atlassian's public DESIGN.md." `pipeline.yaml` has a planned `generate-design-md` stage and output (`DESIGN.md`), split off in m7-manifest (ADR 038).

## What exists today

- **Every fact is already generated:**
  - the token values in each brand, theme, and density (`packages/tokens/explorer.json`);
  - each component's resolved rows (`packages/specs/`) and docs (`packages/docs/`);
  - the manifest and `llms.txt` (ADR 038).
- **The judgment a DESIGN.md opens with is not written anywhere**, because it is undecided:
  - brand and style, voice and tone;
  - when to use the accent color.

  The brief's principles are about architecture (one source of truth, one-way flow), not visual design. You chose to keep placeholder colors and type until you have stress tested the system.
- **Datum has two brands, two themes, and two densities.** A project using Datum picks one brand.

## What others do

- **Google Labs' design.md** (alpha) is "a format specification for describing a visual identity to coding agents":
  - **Front matter:** `version`, `name`, and `description`, then token groups (`colors`, `typography`, `rounded`, `spacing`, `motion`, `components`).
  - **Token values:** CSS colors and px or rem dimensions. References are written `{colors.primary}`, and nested groups such as `light` and `dark` flatten to dot paths.
  - **Component recipes:** properties such as `backgroundColor`, `textColor`, `rounded`, and `padding`, with each variant as its own key (`button-primary-hover`).
  - **Body sections, in order:** Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Motion, Voice & Content Strategy, Components, Do's and Don'ts. Any may be omitted.
  - **Tooling:** `npx @google/design.md` lints a file, diffs two, and exports DTCG or Tailwind.
- **Atlassian's DESIGN.md** (about 81,000 characters):
  - uses that format's front matter and section order, then adds its own sections: Icons, Motion, Voice and tone, Accessibility, Responsive behaviour;
  - says it "diverges from the spec" where it needs to;
  - writes its rules as MUST and SHOULD.
- **Ant Design's design.md** (about 21,000 characters) is closer to the format: flat `colors`, a type scale, `rounded`, `spacing`, and component recipes, plus a Customization section. Its `llms.txt` links it.

## Proposal

### 1. Follow Google Labs' format, as Atlassian and Ant Design do

- **Front matter** from the token values:
  - `colors`: the semantic color tokens, named by their path, with the format's `primary` key mapped to `color.action.primary.background`;
  - `typography`: each composite, with family, size, weight, line height, and letter spacing;
  - `rounded` and `spacing`.
- **Component recipes** from the resolved tables, one per variant and state: `button-primary`, `button-primary-hover`, `button-secondary-disabled`. Each recipe has `backgroundColor`, `textColor`, `rounded`, padding, and height, as references such as `{colors.action-primary-background}`, so the recipe and the palette cannot disagree.
- **Body:** the format's sections in order, where Datum has something to say. Datum's own sections come after, as Atlassian does: Accessibility (each contrast minimum and what the tests check), Icons (the set and when a glyph mirrors), and Axes (the brands, themes, and densities, and how to switch them in CSS).
- **Rules:** written as MUST and SHOULD. They come from facts the repo already enforces:
  - specs bind semantic and shared tokens, never primitives;
  - text meets 4.5:1 and borders and icons 3:1;
  - hover, pressed, and focus-visible are states, not props;
  - the components' usage do and don't lists.

### 2. One file per brand, the default at the repo root

- **Front matter is one identity:** a DESIGN.md carries one set of values, and a project that drops it in uses one brand.
- **Files:**
  - `ds generate` writes `packages/design/<brand>/DESIGN.md` for each brand;
  - `DESIGN.md` at the repo root is the resolver's default brand, so an agent finds it beside `AGENTS.md` and `llms.txt`.
- **Themes:** light and dark both go in each file, as `light` and `dark` color groups, since a product ships both.
- **Density:** the default density is in the values. The Axes section says what compact changes.
- **Size:** about 15 KB per file for today's two components, by my estimate.
- **Linking:** `llms.txt` and the manifest link each file.

### 3. The judgment sections say plainly that they are undecided

Overview, Brand & Style, and Voice & Content Strategy are judgment, so the generator cannot write them. While branding is undecided:
- each says the values are placeholders;
- each names what is fixed regardless (the structure, the axes, the rules) and what is not (hue, type family, tone).

When branding is decided, the prose comes from a new source file with a schema, so it stays authored in one place and validated. That is a later task. This keeps placeholders honest, rather than inventing a brand voice to fill the format.

### 4. Checked by the format's own linter, if you approve the dependency

`@google/design.md` (0.5.0, alpha) lints a file against the format. Two options:
- **Use it:** add it as a dev dependency and run its lint in `ds generate --check` and in the snapshot test, so a generated file that breaks the format fails CI. It is beyond the core stack, so it needs your approval.
- **Don't:** check the front matter's shape with a small schema of our own (ajv, already a dependency), copied from the format's spec. It would drift as the alpha format changes.

### 5. Shown on Agents / DESIGN.md

A Storybook page renders the root DESIGN.md with Storybook's own `Markdown` block (no new dependency), with a brand switch for the per-brand files and the raw text. It sits beside Agents / Manifest.

## Decisions for the owner

1. **Follow Google Labs' design.md format**, with Datum's extra sections after its own (1). The alternative is a free-form Markdown file in Atlassian's spirit, which no linter or exporter could read.
2. **One file per brand, the default at the repo root** (2). The alternative is one file covering both brands, which the format's single-identity front matter does not allow.
3. **Judgment sections say they are undecided**, with no new source file until branding is decided (3). The alternative is a `design/` source file now, with placeholder prose to replace later.
4. **Add `@google/design.md` as a dev dependency** to lint the output (4). The alternative is our own schema for the front matter.
5. **An Agents / DESIGN.md page in Storybook** (5). The alternative shows the file only as raw text on Agents / Manifest.

## If you approve

- **Generation:** `generators/design-md/` writes the files from the token data, the resolved tables, and the specs. The `generate-design-md` stage and its output become implemented under `ds generate`.
- **Tests:** a snapshot test, plus the lint (or our schema, per decision 4).
- **Links:** `llms.txt` and the manifest link the files.
- **Docs:** AGENTS.md, the README, and the brief are updated.
- **Storybook:** the Agents / DESIGN.md page.
- **ADR:** an ADR records the decisions. m7-design-md is then done, and m7-skills is next.

## Sources

- Google Labs, design.md: https://github.com/google-labs-code/design.md (and its docs/spec.md)
- Atlassian, DESIGN.md: https://atlassian.design/DESIGN.md
- Ant Design, design.md: https://ant.design/design.md
