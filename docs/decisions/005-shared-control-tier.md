# ADR 005: A shared control tier of grouped plain tokens, admitted only when two components use it

- Date: 2026-12-07
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Accepted (2026-12-06, by Ben Averill, approving the milestone 2 proposal, decision 9)
- Components: button

## Context

The brief describes a shared tier between semantic and component tokens for properties that families of components share, such as control sizing: `control.md.height`, `control.md.padding-inline`, `control.md.radius`, and `control.md.font-size`, used by Button, Input, and Select alike. It is to be built from grouped plain DTCG tokens, not a custom composite type, and documented as hypertokens (Christine Vallaure's term for tokens that carry several related properties). Most tokens skip this tier.

The brief sets an admission rule: a group enters the shared tier only when at least two components use it. The v1 exception is `control`, created with Button and marked provisional, which warns instead of failing while fewer than two components use it.

Component specs arrive in milestone 3, so in milestone 2 no spec uses any group.

## Decision

1. **Plain grouped tokens.** The shared tier is ordinary DTCG dimension tokens under a group, for example `control.{sm,md,lg}.{height,padding-inline,gap,font-size,radius}`. Every output (CSS, TypeScript, Figma, Swift) treats them like any other token.
2. **Marked on the group.** A shared group carries `"$extensions": { "org.datum.shared": {} }` on the group itself, in every file that defines it. A provisional group uses `{ "provisional": true }`. The marker must be the same in every file.
3. **Admission check.** `ds validate` counts the component specs that use a shared group:
   - With fewer than two specs, an admitted group is an error and a provisional group is a warning.
   - Once two specs use it, a provisional group warns again until the flag is removed.
   - Each message names the group, the specs found, and the fix.
4. **`control` is provisional** and lives in the density files, since its sizes change with density. Its radius points at a brand slot (`brand.radius.*`), so a brand can make controls pill-shaped without a component change.
5. **Specs reference the group, not the leaf.** A spec's size binding names `control.md`, so one token edit updates every control (brief). Milestone 3 defines this in the spec schema.

### Where milestone 2 differs from the proposal

- **The usage count is textual until milestone 3.** With no spec format yet, a spec "uses" a group when its text names a token under it (for example `control.md`). Milestone 3 replaces this with the parsed size bindings. Today the check reports one expected warning: no spec uses `control` yet.
- **`gap` joined the group** beside the brief's four properties, for the space between a control's icon and label.

## Alternatives considered

- **A custom composite type** (one `control.md` token holding height, padding, and radius). Standard DTCG tooling, Style Dictionary, and Figma variables cannot read it, so every generator would need custom handling. The brief rules it out.
- **Every component gets its own size tokens** (`button.md.height`, `input.md.height`). Controls that should line up drift apart one edit at a time; the shared tier exists to prevent that.
- **Every token passes through the tier.** A layer everything must cross adds indirection with no benefit for one-off properties. The admission rule keeps it a half tier.
- **No admission check.** Groups would accumulate with a single user each and become component tokens under another name.

## Consequences

- One edit to `control.md.height` resizes Button, Input, and Select together, in every density.
- The tier stays small, because a group with one user is flagged.
- Until Input lands, `ds validate` and `ds build` print one warning for `control`; that is expected, and CI passes with it.
- Follow-up in milestone 3: parse spec size bindings for the usage count, add Input as the second user, and drop `provisional` from `control` in every density file.
- The token explorer shows shared tokens in their own table, flagged provisional.

## Links

- [ADR 004](004-axis-model.md): the axis model the tier sits in
- [Milestone 2 proposal](../proposals/m2-token-pipeline.md): tiers, validation, decision 9
- [Product brief](../product-brief.md): Shared Control Tier (Hypertokens)
- [tokens/AGENTS.md](../../tokens/AGENTS.md): the shared-tier rule
- `cli/src/lib/tokens/shared-tier.ts`, `tokens/density/comfortable.json`, `tokens/density/compact.json`
