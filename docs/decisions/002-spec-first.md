# ADR 002: Author components as YAML specs and tokens as DTCG, and generate everything else

- Date: 2026-12-06
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-06, decided by the owner in the product brief; recorded here in milestone 1)

## Context

A design system usually keeps the same component in three hand-maintained places: a Figma library, a code library, and documentation. Each copy drifts from the others, and every change is made three times by different people. Drift is the main reason design systems lose trust.

The brief sets Datum's purpose as a public portfolio piece that shows system architecture, token governance, and documented reasoning, plus a reusable base for personal projects. Its core principles fix the shape of the answer: one source of truth, one-way flow, validate everything, tokens underneath and components on top, documented decisions, and start small with one component.

Two prior-art threads shape this: Nathan Curtis's spec-first component authoring (a component is defined by a structured spec before any design or code exists), and the DTCG token format, which reached its first stable release (2025.10) in October 2025. ADR 001 confirmed the two riskiest tools work: Style Dictionary resolves the brand, theme, and density axes, and the Figma Console MCP builds a component set with variable bindings.

## Decision

1. **Sources.** Component specs (YAML, one folder per component in `/specs`) and design tokens (DTCG JSON in `/tokens`) are the only places a component or token change is authored.
2. **Outputs.** React components, Storybook stories, Figma components and variables, component docs, the manifest, `llms.txt`, and `DESIGN.md` are generated from the sources by the `ds` CLI. Nobody edits them by hand, and generated folders say so.
3. **One-way flow.** Changes move from source to outputs only. Figma never writes back to source in v1.
4. **Validation first.** Every source file is validated against a versioned JSON Schema before generation. Errors give file, field, expected value, and a fix, so an agent can correct itself.
5. **References, not values.** Specs bind parts, variants, and states to tokens by name and never hold raw values.
6. **The same rule for project data.** Progress and the pipeline itself are sources too (`progress.yaml`, `pipeline.yaml`), and their displays (PROGRESS.md, Storybook status pages, the future pipeline diagram) are generated.

The test of this decision is the brief's success criteria: a semantic token edit, or a new Button state in YAML, reaches CSS, React, Storybook, and Figma with one command and no manual edits.

## Alternatives considered

- **Figma as the source, code generated from it.** Figma files are hard to diff, review, validate, or version, and pulling structure out of them depends on how carefully each designer builds. It also puts the contract in a tool agents can reach only through a plugin.
- **Code as the source, Figma and docs derived from it.** Code mixes the contract (anatomy, props, states, token bindings, accessibility) with implementation detail, so deriving Figma and docs means parsing intent out of JSX. Specs keep the contract readable to people, agents, and every generator equally.
- **Hand-maintain each output and check for drift.** Detects drift instead of preventing it, and still costs three edits per change.
- **Two-way sync between Figma and code.** Needs conflict resolution and makes "which copy is right" a runtime question. Out of scope for v1 by the brief.

## Consequences

- Easier: one edit per change; every change is a reviewable text diff; agents author and validate specs without touching design tools; outputs can be regenerated at any time; adding a platform means adding a generator, not a team.
- Harder: the spec schema must be expressive enough for real components (layered overrides, composition, accessibility contracts), and it becomes a versioned product of its own (M3). Generators carry the craft that hand-built components would, so their output needs snapshot, accessibility, and visual tests (M5).
- Designers cannot fix a component directly in Figma; a change goes through the spec. Figma output must therefore be good enough to use as is (M6).
- Follow-up: the spec schema (M3), generators for React and Storybook (M4), Figma generation with Code Connect (M6), and docs and agent outputs (M7).

## Links

- [Product brief](../product-brief.md): Purpose, Core Principles, Success Criteria
- [ADR 001](001-spike-findings.md): spike findings for Figma generation and multi-axis tokens
- [ADR 003](003-repo-structure.md): repo structure that applies this decision
