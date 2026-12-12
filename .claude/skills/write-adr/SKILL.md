---
name: write-adr
description: Record an architecture decision as a numbered ADR in docs/decisions from templates/adr.md. Use when a significant decision is made or changed (a tool, a schema shape, a folder layout, a pipeline stage, a dependency, a reversal of an earlier ADR), or when the owner approves a proposal.
---

# Write an ADR

An ADR is the permanent record of one decision and its reasoning, so a later agent can read why before changing it.

1. **Number.** List `docs/decisions/`; the new ADR takes the next three-digit number. File name: `NNN-kebab-title.md`.
2. **Gather.** Read the brief section, proposal, or earlier ADRs the decision touches. A decision that reverses an earlier ADR names it, and that ADR's status becomes `Superseded by ADR NNN`.
3. **Write** from `templates/adr.md`, filling every section:
   - Title states the decision itself ("Use npm workspaces"), not the topic ("Package manager").
   - Context holds facts and constraints; the decision is its own section.
   - Alternatives considered: each real option with the specific reason it lost.
   - Consequences: what gets easier, what gets harder, and follow-up work with its milestone.
   - Status is `Proposed` until the owner approves; then `Accepted (date, by whom)`.
   - Components names the specs whose own design the decision shaped, so their docs pages list it. Leave it out when a component is only an example.
4. **Check.** Every section filled, no placeholder text left, commas or colons where an em dash might go, and links resolve.
5. **Brief.** If the decision contradicts or adds to `docs/product-brief.md`, update that section of the brief in the same pull request and cite the ADR there.
6. **Record.** Add the ADR path to the `files` of this session's entry in `progress.yaml`. A new ADR for the owner to approve also goes in your reply, with the one decision it asks for.
