# ADR 024: Every generator stage is snapshotted from one frozen sample project

- Date: 2026-12-11
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Proposed (for the owner at the milestone 5 review; it carries out the brief's testing strategy and adds no dependency)

## Context

The brief's testing strategy: "Snapshot tests run each generator against a fixed set of sample specs and tokens. Any pipeline change shows a diff of exactly which outputs changed, and snapshots are updated deliberately, never automatically."

The token outputs (CSS, TypeScript, Figma variables, Swift, explorer data) already had snapshots built from a small fixture token set (`cli/test/fixtures/outputs/expected.*`). The other six implemented generator stages had none: `build-icons`, `expand-specs`, `generate-react`, `generate-stories`, `generate-navigation`, and `generate-progress`. Their unit tests check chosen fragments with patterns. `ds generate --check` and `ds build --check` compare committed output with the real sources, so a change to a spec and a change to a generator both show up there, mixed together.

A React template is tied to its spec (ADR 018): it refuses a spec that lacks a part or prop it reads. The sample specs in `cli/test/fixtures/specs/` are fixtures for spec validation, and the sample Button there is older than the Button template.

## Decision

1. **One frozen sample project, `cli/test/fixtures/project/`, feeds every generator snapshot.** It holds a copy of the tokens as of today, the current Button and Icon specs, the sample Card spec (container steps, and a spec with no template), the category list, a four-glyph icon set (one that mirrors), and a small `progress.yaml` and `pipeline.yaml` covering every task status, a blocker, and a planned stage. The repo's own `schema/` is used, so a schema change is tested against it. Nothing in it follows the real sources: a token or spec edit in the repo changes no snapshot.
2. **Each stage's whole output is a snapshot folder,** `cli/test/fixtures/snapshots/<stage>/`, holding the files at the same paths the stage writes in the repo. `cli/test/snapshot.ts` compares a stage's files with its folder, and a failure lists each file as changed, new, or gone.
3. **Snapshots change only deliberately.** `UPDATE_SNAPSHOTS=1 npm test` rewrites each folder, removing files a stage no longer writes, and the diff is reviewed before committing. This is the same switch the token snapshots use.
4. **Every implemented `ds` generator stage in `pipeline.yaml` must have a snapshot.** A test compares the generator stages with the snapshot folders, plus `build-tokens`, whose snapshots live in `expected.*`. A new generator stage fails until it has a snapshot.
5. **The progress and navigation stages return their files as maps,** as the other stages do, so the snapshots test exactly what the CLI writes. The Storybook status data's timestamp is fixed in the test.

## Alternatives considered

- **Snapshot the real repo's output.** That is what `ds generate --check` and `ds build --check` already do, and every token or spec edit would churn it.
- **Feed the snapshots the sample specs used for spec validation.** Templates reject the older sample Button. Keeping one spec set that serves both validation edge cases and every template would tie validation tests to template changes.
- **Run the `ds` commands in a temporary copy and read what they write.** That would also test the commands' wiring, but the CI checks already cover the wiring on real data. The status data's timestamp would need patching, and snapshots would read files back from disk.
- **One snapshot file per stage** (all outputs joined). A failure would not name the file that changed, and the diff would be one large file.

## Consequences

- A change to a generator, template, schema, or pinned dependency (Lucide glyphs, Style Dictionary's resolution) shows as exactly the files it changes. It was shown: renaming the React CSS layer failed `generate-react` with `button.css` and `icon.css` changed; renaming a PROGRESS.md heading failed `generate-progress`; declaring a new generator stage failed the coverage check.
- When a template starts reading a new spec field, the frozen spec must gain it too. The template's own error names what is missing.
- The token copy in the sample project goes stale on purpose. Refreshing it is a deliberate change, reviewed as a snapshot diff.
- The snapshot folder holds `.ts` and `.tsx` copies, so the root `tsconfig.json` excludes it; the real `packages/react/` is still typechecked.
- Follow-up: generate-docs and generate-manifest (milestone 6) each get a snapshot folder when built; the coverage check enforces it.

## Industry practice

Snapshotting a generator's whole output from a fixed input is common; the frozen sample project and the coverage check are Datum's own additions.

- **Style Dictionary** builds real outputs from a fixture token folder in its integration tests and compares each with a committed snapshot file, updated with `npm run test:update-snapshots`.
- **Terrazzo** runs its CLI build per fixture and compares with a committed `*.want.css`, using real design system token sets (GitHub Primer's among them) as input. Its CONTRIBUTING says: "Never blindly accept snapshot changes." Tokens Studio's sd-transforms writes the expected CSS inline in each test instead.
- **Mitosis** compiles shared fixture components to every target and commits a snapshot per target. It also has CI produce updated snapshots as an artifact when local and CI output differ, as Datum's screenshots are made only in CI (ADR 023).
- **Go** keeps `testdata/*.golden` files beside `gofmt` and `go/printer`, rewritten only with an `-update` flag. **Rust's insta** never writes snapshots in CI and stages local changes for a per-snapshot review. **Jest** says snapshots are committed and reviewed with the code, are updated with `-u`, and should stay focused and short.
- Where Datum differs: one sample project feeds every stage, so a change to the shared input shows in every stage at once, and Datum's snapshots are whole files rather than short. A failure names each changed file instead of printing one large diff. The coverage test (every implemented generator stage has a snapshot) has no counterpart in these tools.

## Links

- Brief: Testing strategy, milestone 5
- ADRs: 018 (template per component), 021 (generated stories)
- Files: `cli/test/snapshots.test.ts`, `cli/test/snapshot.ts`, `cli/test/fixtures/project/`, `cli/test/fixtures/snapshots/`
