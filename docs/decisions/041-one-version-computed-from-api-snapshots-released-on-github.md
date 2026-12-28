# ADR 041: One version, computed from API snapshots, released on GitHub

- Date: 2026-12-28
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-28, Ben Averill)

## Context

The brief asks for "semantic versioning for the token package, an auto-generated changelog", with a bump for each kind of change in the playbook table. ADR 035 adds: "m7-versioning replaces the playbook's version bump with a computed one."

- **No version anywhere:**
  - `@datum/react` was generated at 0.0.0;
  - `packages/tokens/` and `packages/icons/` had no `package.json`;
  - there were no tags or releases.
- **The API is already data:** the manifest holds each component's props (type, values, default, required), events, and states, plus every bindable token and icon. The token data holds every value in every brand, theme, and density.
- **npm is out of scope:** the brief lists "Publishing to npm" as out of scope for v1, and the name is unconfirmed. ADR 040 said versioning would add the skills "to the published package".
- **Prior art:**
  - Changesets (Primer, Atlassian, Chakra) takes the bump from a file each pull request adds.
  - semantic-release takes it from Conventional Commit messages.
  - Both decide from what someone said changed.
- **Owner approval:** the owner approved `docs/proposals/m7-versioning.md` as written on 2026-12-28.

## Decision

1. **One version for the whole system.**
   - It is `version` in the root `package.json`, 0.0.0 until the first release.
   - `ds build` writes it into the new generated `packages/tokens/package.json` (`@datum/tokens`) and `packages/icons/package.json` (`@datum/icons`).
   - `ds generate` writes it into `packages/react/package.json` and the manifest's new `release` field.
   - All three packages stay `private`, so none can reach npm by accident.
2. **The bump is computed from the API, against a snapshot of the last release.**
   - **Snapshots:** each release commits `releases/<version>.json`, read from the generated manifest and token data. It holds:
     - each component's props, events, and states;
     - each bindable token's type and its value in every permutation;
     - each icon and its mirror flag;
     - each skill.
   - **Internal tokens:** primitives and brand slots are internal and not in the snapshot.
   - **Rules:**
     - **Major:** something removed; a prop's type changed; a prop made required, or added as required; a default changed; a token's type changed.
     - **Minor:** a component, prop, enum value, event, state, token, icon, or skill added; a prop made optional.
     - **Patch:** a token value or mirror flag changed, or any implemented output changed since the release commit with no API change.
   - **Before 1.0:** each level steps down one: major to minor, the rest to patch.
   - **Raising the bump:** `--bump <level> --reason <text>` raises the bump, and the reason goes in the changelog. Lowering it is refused.
3. **The changelog is generated.** `ds release` writes a section at the top of `CHANGELOG.md`, with headings for Breaking, Added, Changed, and Pull requests:
   - **Breaking, Added, and Changed:** each change, named exactly. A changed token value is given in the default brand, theme, and density.
   - **Pull requests:** each one merged since the last release, read from GitHub's merge commits.

   The first release says "First release" and summarizes what it contains. There is no committed Unreleased section. Architecture / Releases shows it live, from `ds analyze` running the same comparison.
4. **Cutting a release.**
   - **`ds release`:** run on a `release/v<version>` branch, it rebuilds the outputs, computes the version, writes it to `package.json`, rebuilds every package at it, and writes the snapshot and the changelog section. With nothing to release, it refuses.
   - **`ds release --check`:** run in CI and in `ds validate`, it fails when:
     - `package.json`'s version is not the newest snapshot's;
     - a snapshot is malformed;
     - a release has no changelog section.

     So a version set by hand fails.
   - **The Release workflow:** on a merge to main that changes `package.json` to an untagged version, it tags `v<version>` and creates a GitHub Release. The release's notes are that changelog section (`ds release --notes <version>`), and the three packages are attached as `npm pack` tarballs.
5. **GitHub Releases, npm out of scope.** A project installs a package by its release URL. Publishing to npm stays out of v1 until the name is confirmed; it would be one more step in the same workflow. Skills install from the repository with `npx skills add`. This amends ADR 040, whose "adds them to the published package" now reads "installs from the repository at a release".
6. **Architecture / Releases in Storybook.** The page shows the Unreleased changes, with the bump they need, and the changelog. In the pipeline diagram:
   - `release` and `out-releases` (`releases/`, `CHANGELOG.md`, the GitHub Releases) are stages;
   - the change report lists them as run by the owner, apart from CI.

   The playbook bumps stay as a guide for a kind of change. The playbooks and the diagram now say `ds release` computes the bump for the changes made.

## Alternatives considered

- **A version per package.** Consumers could pair packages nothing tested together, and every package is generated from the same sources in one run.
- **Changesets.** It needs a file in each pull request, and its bump is only as right as the author's judgment. Datum can read the change instead.
- **Conventional Commits.** Commit messages here describe the work for a reader, and a missing `!` would ship a breaking change as a patch.
- **Comparing against a git tag instead of a committed snapshot.** It needs tags fetched wherever the comparison runs, Storybook and the tests included. A committed snapshot also lets m7-deprecation check that a removal was deprecated in an earlier release.
- **An Unreleased section kept by every pull request.** Any two open pull requests would conflict on it.
- **npm publishing in v1.** The brief rules it out until the name is confirmed, and it needs an npm token as a secret.

## Consequences

- **The bump is reproducible:** it comes from the API, and the changelog names what changed. A breaking change cannot ship as a patch by a slip in a message. A visible change with no API difference ships as a patch unless the owner raises it with a reason.
- **`release` outputs change on every release:** each generated `package.json`, the manifest's `release` field, and the skills' copied manifests. A release pull request touches them all, by design.
- **Version check in CI:** `ds validate` and CI now fail if `package.json`'s version is changed by hand.
- **Owner-run stages:** the change report has a new `owner` list, for stages run by hand. An ADR edit now also runs `ds analyze`, whose Releases data reads the manifest.
- **The first release:** 0.1.0 is cut on its own branch after this merges, for the owner to merge. After that, `datum-setup` can give the real install lines.
- **Follow-ups:**
  - m7-deprecation adds deprecations to the snapshot, a Deprecated heading, and the check that a removal was deprecated in an earlier release.
  - m7-versioned-docs publishes docs per release.

## Links

- Proposal: `docs/proposals/m7-versioning.md`
- ADR 035 (the computed bump), ADR 038 (the manifest), ADR 040 (amended: skills install from the repository)
- Brief: Versioning and deprecation, Change Lifecycle Playbooks, Out of scope for v1
- Files: `cli/src/lib/release.ts`, `cli/src/commands/release.ts`, `cli/src/lib/git.ts`, `cli/src/lib/affected.ts`, `.github/workflows/release.yml`, `storybook/blocks/releases.tsx`, `storybook/pages/Architecture/Releases.mdx`, `cli/test/release.test.ts`
- Semantic Versioning, item 4 on 0.x: https://semver.org
