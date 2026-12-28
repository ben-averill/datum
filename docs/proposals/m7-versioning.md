# Proposal: semantic versioning and a generated changelog

- Date: 2026-12-28
- Status: Accepted as written (ADR 041), 2026-12-28
- Covers: what carries a version, how the next version is decided, how the changelog is written, how a release is cut, how it is distributed while npm is out of scope, and where people see it

The brief asks for "semantic versioning for the token package, an auto-generated changelog", with a version bump for each kind of change in the playbook table. ADR 035 adds: "m7-versioning replaces the playbook's version bump with a computed one." m7-deprecation, next, builds on this, because the rule that nothing is removed before it has been deprecated for a minor release needs a record of what each release contained.

## What exists today

- **No version anywhere:** `@datum/react` is generated with version 0.0.0 and `private: true`. `packages/tokens/` and `packages/icons/` have no `package.json`. There are no git tags or releases.
- **The API is already data:** the manifest holds every component's props (type, values, default, required), events, and states, plus every bindable token and icon. The token data holds each token's value in every brand, theme, and density.
- **Bumps are words:** each playbook scenario in `pipeline.yaml` has a `bump`, such as "Patch or minor", for the kind of change in general, not for a given change.
- **npm is out of scope:** the brief lists "Publishing to npm" as out of scope for v1, and the Datum name is unconfirmed on npm. ADR 040 said versioning would add the skills "to the published package". With npm out of scope, that needs correcting (decision 5).

## What others do

- **Changesets** (Primer, Atlassian, Chakra): each pull request adds a Markdown file naming the packages it changes, the bump, and a summary. A release command sums them into versions and changelogs. The bump is a person's judgment.
- **semantic-release** and Conventional Commits: the bump is read from commit message prefixes (`feat:`, `fix:`, `BREAKING CHANGE:`). It is fully automatic, but only as accurate as the messages.
- Both decide the bump from what someone *said* changed. Datum's API is data, so it can decide from what *did* change, and still let the owner raise the bump with a reason.

## Proposal

### 1. One version for the whole system

- **One number:** Datum releases as one version. The token CSS, the React components, the icons, the Figma library, the docs, the manifest, and the skills all carry it.
  - The parts are generated from one set of sources and depend on each other: a component binds tokens by name.
  - Separate versions would let a consumer pair React 0.4 with tokens 0.2, a combination nothing ever tested.
- **Where it lives:** the version is `version` in the root `package.json`, npm's own field. Generation writes it into each package's `package.json` and into the manifest, as a new `release` field next to its schema `version`.
- **New package manifests:** `packages/tokens/` and `packages/icons/` get generated `package.json` files (`@datum/tokens`, `@datum/icons`), so all three can be packed.

### 2. The bump is computed from the API, against a snapshot of the last release

- **Snapshots:** each release writes `releases/<version>.json`, the API at that release. It is committed and never edited. It holds:
  - each component's props (type, values, default, required), events, and states;
  - each bindable token's type and its value in every permutation;
  - each icon and whether it mirrors;
  - each skill's name.

  Primitives and brand slots are internal: apps and components may not bind them (ADR 005 and the tier checks), so changing one is not an API change.
- **Rules:** `ds release` compares the current API with the newest snapshot and takes the largest bump:

  | Change | Bump |
  | --- | --- |
  | A component, prop, enum value, event, token, icon, or skill removed; a prop's type changed or made required; a default changed; a token's type changed | Major |
  | A component, prop, enum value, event, state, token, icon, or skill added; later, a deprecation (m7-deprecation) | Minor |
  | A token value, a mirror flag, docs, or anything else in the outputs changed | Patch |

- **Before 1.0:** while the version is 0.x, a major change bumps the minor and anything else bumps the patch, as npm and Cargo read 0.x versions. 1.0.0 is your call, at launch, once branding is decided.
- **Raising the bump:** you can raise the bump, never lower it: `ds release --bump minor --reason "..."`, for a value change you judge visible enough. The reason goes in the changelog.
- **Validation:** `ds validate` checks the snapshots' shape, so a hand edit to one fails.

### 3. The changelog is generated from the same comparison

- **File:** `ds release` writes a section at the top of `CHANGELOG.md`: the version, the date, and the bump with why. Its headings:
  - **Breaking:** each major change, named exactly, such as "Button: prop `size` value `xl` removed";
  - **Added**;
  - **Changed:** token values, each with its old and new value in the default brand, theme, and density;
  - **Deprecated:** filled by m7-deprecation;
  - **Pull requests:** each pull request merged since the last release, read from the merge commits, with its title and link.
- **No Unreleased section:** an Unreleased section, rewritten by every pull request, would make any two open pull requests conflict. What is unreleased is shown live instead (5).
- **Playbook bumps stay:** the `bump` on each playbook scenario stays as a guide for a kind of change. The computed bump decides for a given change, and the playbook's `bump` text says so.

### 4. Cutting a release

1. On a branch `release/v<version>`, `npm run ds -- release` computes the version, writes it to `package.json`, regenerates every output, writes the snapshot, and writes the changelog section. `--check`, run in CI, fails when a release branch's files are not what `ds release` would write.
2. You merge the pull request.
3. A Release workflow on main sees that the version changed. It tags `v<version>` and creates a GitHub Release, with the changelog section as its notes and the packed packages attached (5).

The first release is 0.1.0, with no snapshot before it, so its changelog section says "First release" and lists what it contains.

### 5. Distributed as GitHub Releases, npm stays out of scope

- **What the Release carries:** each GitHub Release attaches `npm pack` tarballs of `@datum/tokens`, `@datum/icons`, and `@datum/react`. A project installs one by URL: `npm install https://github.com/ben-averill/datum/releases/download/v0.1.0/datum-react-0.1.0.tgz`.
- **npm later:** publishing to npm stays out of scope, as the brief says, until the name is confirmed. Adding it later is one more step in the same workflow.
- **Skills:** skills stay installed from the repository (`npx skills add ben-averill/datum`). `datum-setup` gets the real install lines once 0.1.0 exists.
- **Correction to ADR 040:** its "adds them to the published package" becomes "installs from the repository at a release". ADR 040 is amended by the new ADR, not rewritten.

### 6. Shown in Storybook

A Releases page, under Architecture, shows:
- **Unreleased:** what has changed since the last release, and the bump it needs, written by `ds analyze` from the same comparison;
- **Changelog:** `CHANGELOG.md`, rendered.

The pipeline diagram gains `ds release` as a stage, with the snapshots and the changelog as its outputs.

## Decisions for the owner

1. **One version for the whole system** (1). The alternative is a version per package, which lets consumers mix versions nothing tested together.
2. **The bump computed from an API snapshot of each release, raisable with a reason, never lowered** (2). The alternatives are Changesets (each pull request states its bump) or Conventional Commits (the bump read from commit messages).
3. **A changelog generated from the same comparison, with no committed Unreleased section** (3). The alternative is hand-written entries in each pull request.
4. **`ds release` on a release branch, then a workflow that tags and creates the GitHub Release on merge** (4). The alternative is tagging by hand.
5. **GitHub Releases with packed tarballs; npm stays out of scope** (5). The alternative is bringing npm publishing into v1, which needs the name confirmed and an npm token as a repository secret.
6. **An Architecture / Releases page** (6). The alternative shows the changelog only as a file.

## If you approve

- **Code:** `ds release` with `--bump`, `--reason`, and `--check`; the API comparison in `cli/src/lib/`; the version written into each generated package and the manifest; `package.json` files for the token and icon packages.
- **Workflow:** `.github/workflows/release.yml`.
- **Pipeline:** the stage and its outputs in `pipeline.yaml`; `ds analyze` writes the Unreleased data.
- **Storybook:** the Releases page.
- **Tests:** one for each bump rule, the 0.x mapping, the changelog, and the check.
- **Docs:** AGENTS.md, the README, the brief (its change table and its out-of-scope list, naming what replaces npm), and `datum-setup`; an ADR that also amends ADR 040.
- **First release:** I prepare 0.1.0 on its own branch afterwards, for you to merge when you are ready.

## Sources

- Changesets: https://github.com/changesets/changesets
- semantic-release: https://github.com/semantic-release/semantic-release, and Conventional Commits: https://www.conventionalcommits.org
- Semantic Versioning 2.0.0, item 4 on 0.x versions: https://semver.org
- npm's caret ranges for 0.x versions: https://docs.npmjs.com/cli/v10/configuring-npm/package-json#dependencies, with node-semver: https://github.com/npm/node-semver#caret-ranges-123-025-004
