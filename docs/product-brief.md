# Spec-Driven Design System: Product Brief

## Purpose

Datum is an exploration template for design systems: a small, unbranded, working design system used to explore how a design system can be built. What it explores is the pipeline (the sources, the token tiers, the axes, the specs, the generators, and the checks); Button, Icon, and the placeholder brands are there to prove each idea works. It has no finished state. It keeps changing as the landscape of design systems changes, so any part of it can be simplified, replaced, or removed when a better approach appears. Design systems created from it later will differ from one another, since each starts from what Datum was at the time. No systems are created from it yet; that starts when the owner chooses (the owner's direction, 2026-12-30).

The system is architected around a single source of truth. Component specs (YAML) and design tokens (DTCG JSON) are the only places changes are authored. Figma components, React components, and Storybook stories are generated outputs. Brand values and brand prose stay replaceable defaults, since what will carry over is the structure (ADR 039 writes DESIGN.md this way).

The primary goal is that exploration. A second is a public portfolio piece that demonstrates system architecture, token governance, and documented reasoning. A third, later, is a base for personal projects such as High Tower.

Inspiration: Nathan Curtis's spec-first component authoring work (see his Substack posts "Spec-Driven UI Component Development" and "A Spec-first Component Authoring Harness"), Brad Frost's atomic and global design system thinking, and current DTCG token practice.

## Core Principles

1. One source of truth. YAML specs and DTCG tokens are authoritative. Figma and code are never edited by hand.
2. One-way flow. Source files generate outputs. No sync back from Figma to source in v1.
3. Validate everything. Every spec and token file is validated against a schema before generation.
4. Tokens underneath, components on top. Component specs reference tokens by name and never hardcode values.
5. Document decisions. Every architectural choice gets a short written rationale (ADR style).
6. Start small. Prove the full pipeline end to end with one component before adding more.

## Architecture

### Layer 1: Tokens (DTCG)

- Format: W3C Design Tokens Community Group JSON.
- Tiers: primitive (raw values), semantic (intent, such as color.action.primary.background), and component (scoped, such as button.primary.background) where needed.
- Modes: brand, theme (light, dark), and density axes, detailed under Multi-Brand Theming.
- Outputs: CSS custom properties, a TypeScript token map, and Figma variables (collections and modes).
- Tooling: Style Dictionary (v4 or later, with DTCG support). Decided.
- Units (ADR 008): CSS sizes are rem for font sizes, line heights, letter spacing, spacing, control and icon sizes, and breakpoints, so they follow the reader's font size setting. Borders, focus ring width and offset, hairlines, shadows, and radius stay px. Figma and Swift keep px (points) everywhere.

### Shared Control Tier (Hypertokens)

- A shared tier sits between semantic and component tokens for properties that families of components share, such as control sizing.
- Example: control.md.height, control.md.padding-inline, control.md.radius, and control.md.font-size, used by Button, Input, and Select alike.
- Implemented as grouped plain DTCG tokens, not a custom composite type, so standard tooling can read them.
- Component specs reference the group in their size bindings (for example size md uses control.md), so one edit updates every control.
- Documented as hypertokens, after Christine Vallaure's term for tokens that carry several related properties.
- Most tokens skip this tier; it is only for family-wide properties. Record the decision in an ADR.

Admission rule: a group enters the shared tier only when at least two components actually use it. Validation flags any shared-tier group referenced by fewer than two specs, so the tier stays small and optional (a half tier, not a layer everything passes through).

Exception for v1: the control group is created with Button and marked provisional. A provisional group produces a validation warning instead of a failure while fewer than two components use it. The provisional flag is removed once a second component, such as Input, references the group: Text field did, in milestone 8 (ADR 047).

### Multi-Brand Theming

The token system supports multiple brands from the start, demonstrated on the Button.

- Components reference semantic tokens only (for example color.action.primary.background). They never know which brand or theme they render in.
- The semantic layer is the contract. Its names are identical across brands; each brand maps those semantics to its own primitives.
- Brand, theme (light, dark), and density are independent axes that combine, for example Brand B, dark, compact.
- Token source is organized as sets per axis (primitives, brand-a, brand-b, light, dark), resolved into final outputs. Evaluate the DTCG resolver approach for sets and modifiers (verify its status before starting).
- Figma: one variable collection per axis, with modes per value (Brand: A, B; Theme: Light, Dark).
- CSS: brand and theme switch via data attributes on a root element (data-brand, data-theme), with no component code changes.
- Demo scope: two brands times light and dark, four combinations, all shown on the Button in Storybook with a toolbar switcher.
- Guard against combination explosion: validation flags any semantic token missing a value for any brand or theme.
- Write an ADR explaining the axis model and why components stay brand-agnostic.

### Enterprise Readiness

These show the system can handle change at scale, which is what large organizations evaluate most.

- Versioning and deprecation: semantic versioning for the token package, an auto-generated changelog, and deprecated tokens kept as aliases with $deprecated metadata and build warnings, so consumers migrate without breaking. Versioning built (ADR 041): one version for the whole system (tokens, icons, React, Figma, docs, manifest, skills), in the root package.json and written into each package; ds release computes the bump by comparing the API with a snapshot committed at each release (releases/<version>.json): removed or incompatible is major, added minor, anything else patch, one step lower before 1.0, raisable with a reason but never lowered. It writes CHANGELOG.md from the same comparison and the merged pull requests, and the Release workflow tags each release and creates a GitHub Release with the packed @datum/tokens, @datum/icons, and @datum/react. Storybook shows what is unreleased on Architecture / Releases. Deprecation built (ADR 042): a bindable token, component, prop, enum value, or icon is marked in its source ($deprecated with org.datum.replaced-by for tokens, a deprecated block in specs and icons.yaml), with a reason and a replacement; every output flags it (CSS comment, @deprecated JSDoc, a development-only warning in React, Figma variables hidden from publishing, docs and manifest markers with the release it shipped in), DESIGN.md leaves deprecated tokens out, this repository's specs warn at each use, and a skill that names one fails. Removal is allowed only once the newest release snapshot records the item as deprecated; draft components are exempt.
- Enforcement: a lint rule that blocks raw hex values and hardcoded spacing in component code and points to the correct token. Component code is generated, so the rule runs inside `ds generate`: a recipe or override that writes a raw color, length, or font fails generation, naming the token with that value (ADR 025). A Stylelint plugin for apps built with Datum is a later option over the same check.
- Multi-platform output: generate at least one native format (iOS Swift or Android) alongside web, to prove the pipeline is platform-agnostic.
- Governance: a short contribution doc covering who can propose a token, the review process, naming rules, and when a new semantic token is justified versus reusing an existing one. Built (ADR 044): CONTRIBUTING.md links the rules where they live (anyone proposes; the owner decides and merges; three sizes of change, fix, addition, and change of shape, each with its path; five questions for a new semantic token), with a code of conduct adapted from the Contributor Covenant and three issue forms.

### Layer 2: Component Specs (YAML)

Each component has one YAML file describing:

- name, description, status (draft, beta, stable)
- anatomy (named parts, such as container, label, icon-leading, icon-trailing)
- props (name, type, allowed values, default)
- variants and sizes
- states (rest, hover, pressed, focus-visible, invalid, loading, disabled)
- token bindings per part, per variant, per state
- accessibility requirements (role, keyboard behavior, focus treatment, minimum contrast)
- usage guidance (do and don't, short)

A JSON Schema defines what a valid spec looks like. The schema itself is a first-class, versioned artifact.

### Spec Schema Decisions

- Anatomy: every spec lists named parts (for Button: container, label, icon-leading, icon-trailing). All other sections reference these names.
- Props versus variants: props are the component API (size, emphasis, icon placement). Variants are the visual combinations props produce. Keep them separate so Figma variant thinking does not leak into code.
- States: hover, pressed, focus-visible, and loading are states, not props. Disabled is both a prop and a visual state; the schema defines it as a prop that activates a disabled state. Invalid works the same way (ADR 047).
- Platform neutrality: no React-specific terms in specs, so native generators can consume them.
- A prop can be required with another: an optional prop names the boolean prop it must come with (`required-with`), and each generator enforces it in that platform's API, such as a TypeScript union in React (ADR 029).
- Token bindings use layered overrides: a base binding per part, then overrides only where something changes.
- Fixed resolution order: base, then variant, then size, then container, then state. Each override has exactly one predictable result.
- Container queries: a spec says whether it is width hug (sized by its content, the default) or fill (takes its parent's width). Only a fill component responds to its width, with container layers keyed by a shared scale of container.{sm,md,lg} tokens, the same in every brand, theme, and density. The generated CSS makes its root a named container and writes each step's width into an @container rule; a container layer binds only the parts inside the root (ADR 020, which amends ADR 012). Icon and Button are hug.
- The generator expands the layered spec into a fully resolved table of every combination. Humans and agents edit the short layered spec; validation, Figma generation, and docs use the resolved table.
- Rationale: layered specs stay short, show intent, and prevent drift from editing many duplicate entries. The resolved table removes ambiguity about final values. Recorded in ADR 012 (layers, order, and placeholders) and ADR 013 (the resolved table).

### Composition and Behavior

- Composition: specs can reference other components (Button uses Icon) and pass props to them.
- Props only across component boundaries: a parent passes props such as size or tone to a child and never overrides the child's tokens directly. Each component owns its own styling. The one value that carries into a child is foreground, which a part passes to the parts inside it unless they bind their own. Recorded in ADR 014.
- Behavior contract: each spec names the WAI-ARIA Authoring Practices pattern it follows (for example button) and lists the specific keyboard, focus, and ARIA rules the tests verify. The spec never names a library: each platform's generator maps the pattern to its headless primitive (React Aria Components for React, ADR 017), so the spec stays platform neutral (ADR 015).
- Generated React: ds generate writes packages/react/ as TypeScript source, from one renderer in generators/react/ with a recipe per accessibility role that supplies markup and behavior, and an override where a component needs one, with props, defaults, and every styled value from the spec (ADR 018; recipes are an experiment in milestone 8, ADR 046). Each spec state maps to a React Aria data attribute (data-hovered, data-pressed, data-focus-visible, data-pending, data-disabled) and press to onPress. Styles are generated CSS in a datum.components cascade layer, with part names as class names, variant props as data attributes, and every value a token. A component accepts its spec's props and events, a ref, and aria or data attributes, but no className or style (ADR 017).
- Storybook tests read those rules from the spec, so accessibility requirements are checked automatically for every generated state: each story runs in Chromium through Storybook's Vitest addon with axe-core, in every brand and theme, once right to left, and once at compact density, and a generated Accessibility story checks the spec's role, name, keys, blocked events, focus, and announced states on the rendered component (ADR 022).

### Layer 3: Generators

- Code generator: reads spec plus tokens, outputs a typed React component (TypeScript), and a Storybook story covering every variant, size, and state: a Default story with controls written from the spec, a Combinations table of every variant and size at rest and in each state, and a Containers story for a component that responds to its container. A string or icon prop may give an `example` value for stories and docs (ADR 021).
- Figma generator: reads spec plus tokens, builds or updates the Figma component set with variants and variable bindings. Note: the Figma REST API cannot create components, so this runs through the Figma Console MCP. Decided. ds generate writes packages/figma/: Plugin API chunks for figma_execute, run in order (a preflight that writes nothing, variables, text styles, glyphs, then a component set per component), each fully resolved, under 64 KB, an upsert by name that keeps ids and refuses another file, and removing nothing unless asked. A variant is a row of the resolved table; a part turned on by a prop is a boolean property; the focus ring is a part of its own at the ring offset. A binding Figma cannot draw fails generation (ADR 030). ds figma sync runs the chunks in the open file with no agent in between: it serves the Desktop Bridge plugin's local protocol itself, refuses to run chunks older than their sources, stops at the first failure, writes only the styles, glyphs, and variants whose hash changed (--force rewrites all), and removes stale items only with --prune. ds sync runs ds build, ds generate, and ds figma sync as one command (ADR 031). Code Connect: ds generate writes a template per component, mapping each spec prop from its Figma property and leaving defaults out, and a batch template that makes each glyph an Icon; their Figma URLs are placeholders that figma.config.json, written by ds figma sync from the file's node ids, resolves. Each component set also carries its React import and a link to its spec, which works on any plan. Publishing runs in CI on each merge to main that changes the templates or their links, with the owner's token as a repository secret and the library published; the Professional plan accepted it, and Dev Mode shows the generated snippets, nested icons included (ADR 032).
- Docs generator: produces a documentation page per component from the spec (props table, states, accessibility notes, usage). Decided. ds generate writes packages/docs/<name>.json and <name>.md for each component; the generated stories make the JSON the component's Storybook Docs page (usage, anatomy, props, states, tokens with a brand, theme, and density picker, accessibility and what the tests check, Figma, decisions, source), and the Markdown is the same page for agents. An ADR names the components it shaped in a Components line, which ds validate checks (ADR 033).

### Layer 4: Documentation Site

Storybook is the docs site and the home base for the whole project (see Storybook as Home Base). It is the main portfolio deliverable and includes an Architecture page explaining the pipeline, token tiers, and decision log.

### Storybook as Home Base

Storybook is the primary place to view, understand, and navigate the entire system. If something matters, it is visible in Storybook. Storybook only displays: every page is generated from repo files (specs, tokens, progress.yaml, pipeline.yaml, ADRs), so it never becomes a second source of truth.

Storybook contains:

1. Start Here: a home dashboard showing current phase, milestone progress bars, the next task, failing checks, and recent agent activity, with links into every section below.
2. Project Status: full progress by phase and milestone, blockers, and the since-you-were-away summary.
3. Architecture: the interactive living pipeline diagram with state overlay, change scenarios, and lifecycle playbooks; and analysis pages generated from the specs and tokens: Dependencies (what each component binds, places, and generates, and the blast radius of a change) and Styling (token usage by component and by token, and unused tokens) (docs/proposals/m6-analysis-and-authoring-log.md).
4. Decisions: the full ADR log, filterable by status, with links to related specs.
5. Foundations: token explorer showing every token across brand, theme, and density, with tier and references; and Iconography, showing the icon set with its size tokens and usage rules.
6. Components: generated docs, stories, resolved token tables, and accessibility test results.
7. Patterns: documented combinations. Not built yet: moved to Dogfooding at the milestone 7 review, when a real screen gives combinations to document.
8. Releases: changelog (Architecture / Releases, with what is unreleased, ADR 041), migration guides and deprecations (Architecture / Migration, ADR 042).
9. Agents: manifest viewer (Agents / Manifest, ADR 038), DESIGN.md (Agents / DESIGN.md, ADR 039), skills (Agents / Skills, ADR 040), AGENTS.md rules (not built yet: moved to Hardening at the milestone 7 review), the agent activity log, and the authoring log: a timeline per task of what the agent read, wrote, and checked.
10. Governance: contribution process, naming rules, and repo map showing where every file type lives, each shown from the file that holds it (ADR 044).

### Information Architecture

Components are grouped by purpose, not by atomic level. Atomic design informs how components compose, but atom, molecule, and organism labels are not used for navigation.

Storybook top-level sections:

1. Foundations: tokens, color, typography, spacing, iconography, motion. The icon set is a foundation (ADR 009): it is shared by every component that draws a symbol and changes one glyph at a time.
2. Components: grouped by purpose: Actions, Forms, Navigation, Feedback, Data Display, Media, Layout (listed in specs/categories.yaml). Button lives in Actions; the Icon component lives in Media.
3. Patterns: documented combinations of components.
4. Architecture: pipeline overview, token axes, spec schema, the ADR log, and the analysis pages.

Component folders in /specs stay flat. Each spec declares its category in metadata (for example category: actions), and the Storybook navigation is generated from it, so recategorizing a component is a one-field change.

### Documentation Strategy

Everything factual is generated from source; only judgment is hand-written. This prevents docs drift.

- Generated from specs and tokens: props tables, anatomy, states, token bindings, and accessibility rules.
- Hand-written: usage guidance, do and don't examples, and rationale linked to the relevant ADRs. Short guidance lives in the YAML spec; long-form pages live in an MDX file beside it.
- Three audiences: designers and engineers through the docs site, agents through manifest.json and an llms.txt file mapping the docs (packages/docs/<name>.md, ADR 033).
- Live token view: each component page shows its resolved tokens for every brand and theme combination.
- Completeness check: validation fails if a component marked beta or stable has no usage guidance (ADR 016), so guidance exists before anyone depends on the component.
- Docs platform: Storybook is the home base for all documentation and project visibility. A separate public site may be generated later from the same sources, but Storybook remains the primary working view.
- Migration guides: every deprecation automatically generates a migration entry with what changed, the replacement, and a before and after example. Entries are grouped per release. Built (ADR 042): packages/docs/migration.md, generated by ds generate from the sources and releases/, newest release first with Unreleased on top, removals filed under the release that removed them; shown on Architecture / Migration, listed in llms.txt and the manifest, and linked from each changelog section's Deprecated and Removed headings.
- Versioned docs: docs are published per release so consumers can view the version they use, not only the latest. Generated docs make this cheap. Built (ADR 043): GitHub Pages at ben-averill.github.io/datum, from the gh-pages branch; each release gets a write-once folder, v<version>/, with its Storybook and its agent files (llms.txt, DESIGN.md, the manifest, the Markdown docs), and next/ follows main. The root redirects to the newest release and holds its llms.txt. A Version menu in Storybook's toolbar opens the same page in another version, and old versions say which release is latest. The Docs workflow publishes, and ds site assembles each folder.

### Living Pipeline Diagram

The pipeline itself is defined as data, so its visual representation can never drift from how it actually runs.

- pipeline.yaml declares every stage as a node (sources, validators, generators, outputs) and every dependency as an edge, plus the CLI command that runs each stage.
- The CLI reads pipeline.yaml to decide what runs and in what order (ds sync, ADR 034). Because the CLI and the diagram share one definition, changing the pipeline changes the diagram automatically.
- The Architecture section of Storybook renders pipeline.yaml as an interactive flowchart (Architecture / Pipeline). ds analyze lays it out top to bottom into storybook/.generated/analysis.json, and the page draws it as SVG with no layout library (ADR 035).
- Interactive scenarios: the viewer picks a change type and the diagram highlights affected nodes, shows the commands that run, the files that change, the components it changes, and the resulting version bump. The scenarios are the playbook's rows, kept in pipeline.yaml under scenarios and run through the same code as ds sync; the viewer can also pick any source file (ADRs 035 and 036).
- Architecture / Dependencies and Architecture / Styling come from the same ds analyze run, built from the resolved tables, the token data, and the references in tokens/. A token or component's blast radius names the components and rows it reaches and only the generated files a change to it rewrites (ADR 036).
- Validation fails if a stage exists in code but not in pipeline.yaml, or the reverse.

### Change Lifecycle Playbooks

Each change type has a documented playbook, a matching CLI path, and a scenario in the interactive diagram. The playbooks are steps on each scenario in pipeline.yaml, checked by ds validate (each command must exist, each task it waits for must be open), shown on Architecture / Pipeline and generated into packages/docs/playbooks.md for agents (ADR 037). The CLI path for most changes is ds sync; ds new component waits until components are added often enough to need it.

| Change | What happens | Version bump |
| --- | --- | --- |
| Edit a token value | Validate, rebuild tokens, regenerate affected components, Figma variables update, visual regression flags diffs | Patch or minor |
| Add a token | Validate naming and that every brand and theme has a value, rebuild, manifest updates | Minor |
| Add a component | ds new component scaffolds the spec (from Hardening; until then, written by hand), validate, generate React, Storybook, Figma, docs, manifest | Minor |
| Add a variant or state | Edit the spec, expanded table regenerates, all outputs update, tests cover the new state | Minor |
| Deprecate a token or component | Mark deprecated with a replacement, build warnings, alias kept, changelog and docs flag it | Minor |
| Rename | Treated as deprecate plus add, old name aliased to new until the next major | Minor, then major on removal |
| Remove | Only after a deprecation period; build fails for any remaining references | Major |
| Change the pipeline itself | Edit pipeline.yaml and the stage code, write an ADR, diagram updates automatically | Depends on output impact |

The version bump column is a guide for each kind of change. ds release computes the bump for the changes actually made, from the API (ADR 041).

Deprecate and remove are two separate steps. Deprecation is the warning: the item still works, builds warn, docs flag it, and the replacement is named. Removal is the deletion: any remaining reference fails the build. Nothing can be removed without first being deprecated, and the deprecation lasts at least one minor release so consumers have time to migrate. Validation enforces this by refusing to remove anything not already marked deprecated. As built (ADR 042), "at least one minor release" means the deprecation shipped in a release before the removal: ds validate and ds release --check compare with the newest snapshot in releases/. Components still draft are exempt, since draft means not yet dependable.

## Repo Structure

Approved in ADR 003; the full map, with what each folder holds, is the table in AGENTS.md.

- /tokens (DTCG JSON source)
- /icons (the curated icon set, icons.yaml)
- /specs (component YAML source, and categories.yaml)
- /schema (JSON Schemas for every YAML source and the specs)
- /cli (the ds CLI, one module per pipeline stage)
- /generators (progress and navigation today; code, figma, and docs later)
- /storybook (the Storybook app, display only)
- /packages/tokens, /packages/icons, /packages/specs (generated and committed, do not edit)
- /packages/react (generated components, do not edit; milestone 4)
- /stories (generated Storybook stories, do not edit; milestone 4)
- /docs/decisions (ADRs), /docs/proposals (proposals awaiting approval), /templates

## Agent-Friendly Repo Conventions

No official Anthropic or OpenAI folder standard exists. These conventions follow their published guidance and common practice so agents can navigate the repo predictably.

- Root AGENTS.md (open standard backed by OpenAI and others) as the primary agent entry point: what the repo is, the source of truth rule, the CLI commands, and a map of every top-level folder. A short CLAUDE.md at the root points to AGENTS.md.
- Nested AGENTS.md files in /tokens, /specs, /schema, and /generators with local rules only, such as naming conventions and how to add a new file there. Each is added when its folder first gains local rules, never as a placeholder (ADR 003); /tokens and /specs have them today.
- A .claude folder for Claude Code: /commands (reusable slash commands such as new-component and release), /skills (packaged workflows such as writing a spec or an ADR), and /agents (subagents). Two ship: `spec-reviewer` and `accessibility-checker`, read-only reviewers that give every checklist item a verdict and report findings with a fix, run before a pull request that changes a spec or template, with their verdicts in it (ADR 027).
- One component per folder in /specs (for example /specs/button/button.spec.yaml), with matching names in every generated output.
- Generated folders carry a GENERATED.md stating they are build output and must not be edited, and are listed in AGENTS.md as read-only.
- /docs/decisions holds ADRs numbered sequentially (001-spec-first.md), so agents can read the reasoning behind past choices before changing them.
- Templates live in /templates (spec, ADR, component docs) and are used by the CLI and agents alike.
- Keep context files short and current. An outdated AGENTS.md is worse than none, so updating it is part of every milestone.

## v1 Scope

In scope:

- The full pipeline proven end to end on one component, Button, plus the Icon it composes.
- Token pipeline: stable DTCG, OKLCH primitives, semantic tier, provisional shared control tier, two brands times light and dark, density axis, fixed type scale, outputs to CSS, TypeScript, Figma variables, and one native format.
- Spec schema with layered overrides, composition, and accessibility contracts.
- Generated React (on a headless primitive), Storybook, Figma (with Code Connect), docs, manifest, llms.txt, and DESIGN.md.
- CLI (validate, build, generate at minimum), AGENTS.md files, and .claude commands and skills.
- Quality: CI on every pull request, generator snapshot tests, accessibility and visual regression tests, RTL and pseudo-locale support.
- Enterprise readiness: versioning, deprecation, lint enforcement, governance doc, migration guides, versioned docs.
- Living pipeline diagram, change playbooks, ADRs, license file.

Out of scope for v1:

- Sync from Figma back to source
- Publishing to npm (releases ship as GitHub Releases with packed tarballs instead, ADR 041)
- Components beyond Button and Icon, except a draft Text field, added in milestone 8 to test what adding a component costs (docs/proposals/m8-first-exploration-round.md)

## Milestones

0. Spike (before milestone 1): prove the Figma Console MCP can generate a component set with variable bindings, and that Style Dictionary resolves the brand, theme, and density axes. Report findings, write an ADR, and stop for review.
1. Foundation and visibility: repo scaffold, AGENTS.md and CLAUDE.md, progress.yaml and generated PROGRESS.md, ADR template and ADR 001 (why spec-first), license file, a CI skeleton, pipeline.yaml, and a Storybook shell with the Start Here and Project Status pages working from day one.
2. Token pipeline: stable DTCG source, OKLCH primitives with generated scales and contrast checks, semantic tier, provisional shared control tier, brand, theme, and density axes, fixed type scale, icon size tokens, and builds to CSS (cascade layers, light-dark()), TypeScript, Figma variables, and one native format. Token explorer in Storybook.
3. Spec schema: layered overrides with fixed resolution order, composition, accessibility contracts, category metadata, and validation with agent-actionable errors. Icon and Button specs.
4. Code generation: React for Icon and Button on a headless primitive, logical properties for RTL, container queries, generated Storybook stories with brand, theme, density, direction, and pseudo-locale toggles.
5. Quality: accessibility tests, visual regression, generator snapshot tests, lint enforcement, and full CI gating every pull request.
6. Figma: generation via the Figma Console MCP, linked to code with Code Connect.
7. Docs, agents, and release: generated component docs, living pipeline diagram with state overlay and change scenarios, playbooks, manifest, llms.txt, DESIGN.md, skills, versioning, deprecation, migration guides, and versioned docs.
8. First exploration round: review the whole pipeline against the current landscape of design systems and for what is more than it needs to be, agree with the owner what to simplify, replace, try, or keep, then make those changes. Starts with a proposal. The approved one (docs/proposals/m8-first-exploration-round.md) asks what adding a component costs: it tries shared recipes in place of a template per component, adds a Text field as the third component to test them, and simplifies the session history and the authoring log.

## Project Phases

Ideation and planning are complete. The remaining phases, in order:

1. Spike: a few days proving the riskiest parts work before the full build. Confirm the Figma Console MCP can reliably generate a component set with variable bindings, and that Style Dictionary resolves the brand, theme, and density axes. Adjust this plan based on results and record findings in an ADR.
2. Build: complete the milestones in order, with a review at the end of each.
3. Exploration: ongoing, in rounds, each a milestone that starts with a proposal. A round looks at how design systems are being built now and tries, simplifies, or replaces parts of the pipeline. The first is milestone 8 in progress.yaml. This phase has no end condition: the owner decides when to start a later phase, and exploration can continue alongside it.
4. Dogfooding: build one real screen with Datum, such as a High Tower service interval dashboard, and log every friction point. Document the combinations it uses on the Patterns page. Starts with a proposal for the screen.
5. Hardening: fix dogfooding issues, tidy docs, confirm every significant decision has an ADR. Build what milestone 7 left: the AGENTS.md rules page under Agents, ds new component, and ds check.
6. Storytelling: write the portfolio case study covering the problem, key decisions, tradeoffs, and what would change next.
7. Launch: publish the docs site and repo, then share on LinkedIn.

Creating design systems from Datum has no phase yet; the owner adds one when they want to start.

## Resuming Work

This project will be paused and resumed often, so the repo must always say where things stand.

- PROGRESS.md at the root records the current phase, current milestone, what was last completed, what is next, and any blockers, with a dated entry for every work session.
- AGENTS.md tells every agent to read PROGRESS.md first and update it at the end of each session.
- A ds status command prints the current phase, milestone, failing checks, and the next task.
- Every milestone ends with a short summary entry so anyone, human or agent, can pick up without rereading the whole history.

### Session Enforcement

Instructions alone cannot guarantee handoffs, because agents do not reliably know when a session ends. Enforcement is layered:

- Claude Code hooks: a Stop hook checks whether source files changed without a session logged in logs/sessions/ (ADR 045) and, if so, requires the handoff before stopping. A SessionStart hook loads the progress summary automatically. A PostToolUse hook regenerates the outputs an agent's edit affects, and a git pre-commit hook blocks a source committed without its outputs (ADR 034). Confirm current hook names in the Claude Code docs.
- CI backstop: a pull request fails if source files changed but no session was logged (ADR 045).
- Git fallback: if a session ends abruptly, ds status reconstructs recent work from commit history.
- Test: deliberately skip a handoff in one session and confirm both the hook and CI catch it.

### Human Review Gate

No code reaches main without a human reviewing it.

- Agents always work on branches and open pull requests. They never push to main and never merge.
- Branch protection on main requires a pull request and all CI checks passing, with zero required approvals: agents commit as the owner's own account, and GitHub does not let an account approve its own pull request. The human gate is the merge itself, which only the owner performs (ADR 003, revised in the milestone 1 review; there is no separate bot account).
- "All CI checks" is one required check, the `checks` job, which passes only when every other CI job succeeded, accessibility and visual tests included. `ds validate` fails when a job is outside it or an implemented pipeline stage has no CI step (ADR 026).
- Agent work stays identifiable through its m<N>/ branch, its pull request, and the by field of its session entry in logs/sessions/.
- Claude Code permission settings deny git push to main, merging, and force pushes, so the rule holds even if instructions are ignored.
- Every pull request includes a generated summary: what changed, why, the related milestone, and screenshots or visual regression diffs for UI changes.

### Progress Visibility

Progress is tracked as data so it can be visualized, following the same source-of-truth principle as the rest of the system.

- progress.yaml is the source: phases, milestones, tasks, status per task, dates, and who completed it (person or named agent). PROGRESS.md is generated from it and the newest five sessions. Sessions are in logs/sessions/, one file per milestone (ADR 045).
- Storybook Project Status page, generated from progress.yaml: a progress bar per phase and per milestone, the current task highlighted, blockers flagged, and a timeline of completed work.
- Pipeline diagram overlay: the living pipeline diagram colors each stage by state (not started, in progress, working, failing), so the build state is visible at a glance. Working and failing come from each step's last ds sync run on this machine, recorded in storybook/.generated/state.json; a stage whose source changed since is stale, and one that runs only in CI is not checked here (ADR 035).
- Since-you-were-away summary: ds status --since <date> lists what changed, which agent did it, which checks are failing, and the single recommended next task.
- Agent activity log: every agent session appends a dated entry with what it did, files touched, and links to pull requests, so agent work is never invisible.
- Authoring log: logs/authoring/ (committed) records how each task was built, read from Claude Code transcripts: reads by category, writes, checks passed and failed, active time, and time to first write, with paths and times only (ADR 028). Each handoff adds to it, before the commit (ADR 045).
- Session handoff rule in AGENTS.md: no agent session ends without updating progress.yaml and writing a one-paragraph handoff note in logs/sessions/.

## Success Criteria

- Changing a semantic token value in source updates CSS, Storybook, and Figma with one command and no manual edits.
- Adding a new Button state in YAML produces the new state in React, Storybook, and Figma.
- An invalid spec or a reference to a nonexistent token fails validation with a clear error.
- A reviewer can understand the architecture from the docs page alone.

## Instructions for Claude Code

- Read this entire brief before doing anything. Tooling is decided: Style Dictionary for tokens and the Figma Console MCP for Figma generation.
- Start with the spike (milestone 0). Report results and stop for review before milestone 1.
- Set up progress.yaml, AGENTS.md, and the Storybook Start Here page in milestone 1, before any token or component work, so progress is visible from the start.
- Propose the repo structure in detail and wait for approval before scaffolding.
- Work one milestone at a time. Stop at the end of each milestone for review.
- At the end of every session, update progress.yaml and write a handoff note.
- Never hand-edit generated output folders. Mark them clearly as generated.
- Write an ADR for every significant decision, using the ADR template.
- Ask before adding dependencies beyond the core stack.
- Use throwaway placeholder token values until real color and type decisions are made.
- Writing rule: do not use em dashes in any docs or comments.

## Agent Support

The pipeline must work for two kinds of agents: agents that author the system, and agents that consume it to build UIs.

### Authoring agents

- AGENTS.md (and CLAUDE.md) at the repo root stating the rules: edit only /tokens and /specs, never generated folders, always run validate then generate.
- Validation errors are machine-actionable: file path, field path, what was expected, and a suggested fix, so an agent can correct its own mistakes.
- Every operation is one deterministic, non-interactive command with a non-zero exit code on failure.

### Consuming agents

- A generated manifest (manifest.json) listing every component with its props, variants, states, token bindings, accessibility notes, and usage guidance. Built (ADR 038): packages/manifest/manifest.json, a compact index with a JSON Schema and a version, holding each component (bindings by part property, not every resolved row), the bindable tokens and which components bind them, the icons, and the playbooks, linking to the generated files that hold every row and value. llms.txt at the repo root maps the Markdown docs. Storybook shows both on Agents / Manifest. No token has a description yet; they wait until the token set is settled.
- A small MCP server (later milestone) exposing tools such as list_components, get_component, search_tokens, and get_usage_guidance, backed by the manifest.
- Usage guidance in specs is written for agents as well as humans: when to use, when not to use, and the preferred alternative.

### Portable Context and Skills

- DESIGN.md: a portable, generated file giving agents the system's design context (principles, token overview, component inventory, key rules), so it can be dropped into any project that uses the system. Modeled on Atlassian's public DESIGN.md. Built (ADR 039) in Google Labs' design.md format, which Atlassian and Ant Design also follow: one file per brand in packages/design/<brand>/DESIGN.md and the default brand's at the repo root, written by ds generate and linted with @google/design.md (a dev dependency the owner approved). Brand, style, and voice are written as template defaults, since the owner may fork Datum to try other pipelines and architectures. Storybook shows it on Agents / DESIGN.md.
- Published agent skills: packaged instructions for building with the system, such as composing a form or choosing the right button emphasis, distributed alongside the package. Built (ADR 040) in the Agent Skills open standard, as 18 of the 21 systems in Kaelig's survey ship them: hand-written skills/<name>/SKILL.md (datum-setup, datum-buttons, datum-review), each with references/ copied by ds generate from the docs, DESIGN.md, and the manifest it links. ds validate checks the front matter and every component, prop, value, glyph, token, link, and command a skill names. Installed with npx skills add ben-averill/datum, from the repository at a release (ADR 041; npm is out of scope for v1). Composing a form waits for an input component. Storybook shows them on Agents / Skills.
- Reference: Kaelig's State of AI in Design Systems survey (July 2026), covering how around 20 open-source systems ship MCP servers, agent skills, and llms.txt: https://github.com/kaelig/state-of-ai-in-design-systems

## CLI

A lightweight CLI wraps the pipeline so humans and agents use the same commands. Working name: ds.

1. ds validate: validate all tokens and specs against the schema.
2. ds build: build tokens to CSS, TypeScript, and Figma variable payloads.
3. ds generate [component]: generate React, Storybook, and docs output for one or all components.
4. ds figma sync [component]: push generated components and variables to Figma through the Figma Desktop Bridge plugin, the one the Figma Console MCP uses (ADR 031).
   ds sync [path...]: every output from the sources, Figma included, with one command (ADR 031). Decided. Its steps (ds build, ds generate, ds figma sync, ds progress) and their order come from pipeline.yaml, and given changed paths it runs only the steps they affect. It runs on each save under npm run dev (ds dev, with Storybook, and Figma while the plugin is open), after each agent edit (a Claude Code PostToolUse hook, without Figma), and as a check before each commit (a git pre-commit hook that blocks a source staged without its outputs). ds sync --check with paths covers what ds check was planned for (ADR 034).
5. ds new component <name>: scaffold a new YAML spec from a template. Not built yet: moved to Hardening at the milestone 7 review.
6. ds manifest: decided as part of ds generate, not a command of its own: it writes packages/manifest/manifest.json and llms.txt with the docs, so ds sync and ds generate --check cover them (ADR 038).
7. ds check: run validate, build, and generate in dry-run mode and report what would change. Not built yet: moved to Hardening at the milestone 7 review; ds sync --check covers most of it today.
8. ds status [--since date]: print the phase, milestone, next task, blockers, and checks, or what changed since a date (see Resuming Work).
9. ds progress: regenerate PROGRESS.md and the Storybook status and navigation data from progress.yaml and the specs.
10. ds icon add <name>: add Lucide glyphs to the icon set, judging each one's right-to-left mirror flag from its name.

All commands support a --json flag for machine-readable output. v1 needs only validate, build, and generate; the rest can follow.

## Architecture Decision Records

Every significant decision is recorded as an ADR in /docs/decisions, numbered sequentially (for example 004-fixed-type-scale.md).

Each ADR includes:

- Number and title
- Date
- Author
- Status: proposed, accepted, deprecated, or superseded
- Context: the problem and constraints
- Decision: what was chosen
- Alternatives considered and why they were rejected
- Consequences: tradeoffs and follow-up work
- Links: related ADRs, specs, or pull requests

ADRs are never rewritten after acceptance. A changed decision gets a new ADR that supersedes the old one, and the old one's status is updated to link forward, so the full history stays intact. The template lives in /templates and the CLI provides ds new adr.

## Quality, Coverage, and Release

These are part of v1.

### Continuous Integration

- A GitHub Actions workflow runs each step's check on every pull request: validation, token build, generation, accessibility tests, and visual regression.
- A drift check confirms generated output matches source, so hand edits to generated files fail CI.
- Pull requests cannot merge while any check fails.

### Generator Testing

- Snapshot tests run each generator against a fixed set of sample specs and tokens.
- Any pipeline change shows a diff of exactly which outputs changed, and snapshots are updated deliberately, never automatically. Every generator stage runs against one frozen sample project in `cli/test/fixtures/project/`, and each stage's whole output is a snapshot folder; a new generator stage fails the tests until it has one (ADR 024).

### Internationalization

- Components use CSS logical properties (inline-start and inline-end instead of left and right), so right-to-left layouts work without extra code. ds generate fails on a component stylesheet that names a left or right side, and a test holds Storybook's own stylesheets to the same rule (ADR 019).
- Layout follows the page's dir attribute; keyboard direction (which arrow key moves forward) follows React Aria's locale. Apps set dir and lang on the page and the same locale in React Aria's I18nProvider (ADR 019). Specs name arrow keys as in a left-to-right layout, and they swap in a right-to-left one.
- Storybook includes a direction toggle (LTR and RTL, setting `dir` and React Aria's locale together) and a pseudo-locale toggle with accented text, expanded by IBM's rates for its length, to test truncation and wrapping (ADR 021).
- Icons that imply direction (arrows, chevrons) declare whether they mirror in RTL in the icon set (icons/icons.yaml), one flag per glyph. The Icon component reads the flag; no prop sets it.

### Icon and Typography Tokens

- Typography tokens: font family, size scale, line height, weight, and letter spacing as primitives, combined into semantic composite tokens (for example typography.body.medium) per the DTCG typography type. Each brand may map to its own families.
- Fixed type scale, not fluid: sizes are identical in Figma and code. The density axis (compact, comfortable) adjusts sizes and line heights. Record the decision against fluid type in an ADR.
- Icons: Lucide (lucide-static, pinned; ISC licensed, with MIT for the glyphs from Feather, both permitting redistribution), chosen by the owner and recorded in ADR 009.
  - A curated list in icons/icons.yaml, about 20 glyphs to start, grown with ds icon add <name>. ds validate checks every name against the pinned release, and ds build writes the set with Lucide's license to packages/icons/.
  - Size tokens (icon.size.*) tie to the line heights of the type scale. Stroke width is its own token, icon.stroke-width, in px, applied as Lucide's absoluteStrokeWidth does (the generated Icon draws non-scaling strokes), so strokes keep the same width at every icon size; specs bind it through a stroke-width property (ADR 011).
  - Color binds through semantic tokens (color.icon.*), or follows the foreground of the part an icon sits in, as inside a button.
  - Selected and active states change color or background, never swap to a filled glyph.
  - The pipeline generates an Icon component and Figma components. Button consumes Icon through composition, passing a glyph name and a size.

### License and Name

- License: add an open-source license file (for example MIT). Without one, a public repo is legally all rights reserved and nobody can reuse it. This is a software license, not a trademark.
- Name: the system is called Datum (working name), after a fixed reference point everything is measured from, reflecting the single source of truth.

## Core Technical Commitments

These are part of v1, not future work. Each is assigned to a milestone above and must be complete before v1 is done.

- [x] OKLCH color: author color primitives in OKLCH, generate tonal scales, and check contrast automatically during validation.
- [x] Modern CSS output: cascade layers for ordering, container queries for component-level responsiveness (ADR 020), and light-dark() for theme modes.
- [x] Headless accessibility primitives: build interactive components on React Aria Components, with the system's own styling layer on top (chosen in ADR 017).
- [x] Storybook testing: automated accessibility checks and visual regression on every generated variant and state: axe-core and each spec's accessibility contract on every story (ADR 022), and each story's screenshot compared with a reference image made only in a pinned Linux container, updated by a workflow and reviewed as image diffs in the pull request (ADR 023).
- [x] Figma Code Connect: link each generated Figma component to its generated React component (templates generated from the specs and linked by ds figma sync, and published, ADR 032).
- [x] Stable DTCG: build tokens against the stable DTCG specification (verify current version before starting).

## Open Questions

- Name: Datum is the working name. Confirm npm package and domain availability before the docs site is published.
- Storybook is the home base; a separate public docs site is optional later and must be generated from the same sources. Storybook itself is published per release on GitHub Pages since ADR 043; Launch can add a custom domain.
- MCP server timing: after the manifest is stable.
