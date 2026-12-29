# Proposal: versioned docs per release

- Date: 2026-12-28
- Status: Accepted (2026-12-28, Ben Averill), as ADR 043
- Covers: where the docs are published, how each release keeps its own copy, how a reader moves between versions, and what agents get at each version

The brief asks: "Versioned docs: docs are published per release so consumers can view the version they use, not only the latest. Generated docs make this cheap." ADR 038 adds a follow-up: "m7-versioned-docs, when Storybook is deployed, copies `llms.txt` to the site root." ADR 042 adds that versioned docs "can link each release's guide section."

## What exists today

- **Nothing is deployed.** Storybook is built in CI (`npm run build-storybook`) and thrown away. The repository is public; GitHub Pages is off. The brief's Launch phase says "Publish the docs site and repo", and its open questions say "Confirm npm package and domain availability before the docs site is published."
- **Releases are tagged.** The Release workflow (ADR 041) tags `v<version>` and creates a GitHub Release; 0.1.0 is out.
- **The Markdown docs are already versioned by tag.** `packages/docs/<name>.md`, `migration.md`, `playbooks.md`, `llms.txt`, the manifest, and DESIGN.md are committed, so `blob/v0.1.0/packages/docs/button.md` is the 0.1.0 page. Nothing links readers there yet.
- **A Storybook build is 8.9 MB** (119 files). GitHub Pages allows 1 GB per site, so about a hundred releases fit before retention matters.

## What others do

- **A folder per release plus a latest alias** is the common pattern: Arizona's design system publishes each tagged release's Storybook into its own folder, keeps a latest copy, and redirects the root to it; it never publishes untagged commits.
- **Write once, never rebuild:** a deploy that replaces the whole site loses the old versions, so teams keep the old folders on a branch (Upfluence) or preserve `dist/` between deploys (the Storybook semantic version addon, which also builds a root Storybook with a version switcher from a `versions.json`).
- **Tags as the snapshot:** some systems skip a hosted switcher and point readers at the git tag, which already holds every generated page.
- **Storybook itself** has no per-version docs; its composition `refs` can show a versions menu for a composed Storybook, but not for the host, and composition adds an iframe per ref.

## Proposal

### 1. Publish to GitHub Pages, one folder per release

- **Where:** `https://ben-averill.github.io/datum/`, served from a `gh-pages` branch. No domain is needed, so the name question stays open for Launch, which can add a custom domain later without moving anything.
- **Layout:**

  ```text
  /                 redirects to the newest release
  /versions.json    every published version, newest first, and which is latest
  /llms.txt         the newest release's llms.txt (ADR 038's follow-up)
  /v0.2.0/          that release's Storybook, plus its llms.txt, manifest, DESIGN.md, and Markdown docs
  /v0.1.0/
  /next/            main, rebuilt on every merge, marked unreleased
  ```

- **Write once:** a release folder is written by the Release workflow when it tags the version, and never again. The workflow builds Storybook at the tag and commits the folder, `versions.json`, the root redirect, and the root `llms.txt` to `gh-pages`, never touching other folders. `next/` is the only folder that is rewritten.
- **Backfill:** the workflow can be started by hand for an existing tag. 0.1.0 is published this way; it predates the version switcher, so its pages show none (the newer versions still list it).

### 2. Moving between versions

- **A version menu in the Storybook toolbar,** written as a small manager addon in `storybook/.storybook/manager.ts` with Storybook's own addon API (no new dependency). It reads `/versions.json` at runtime, so an old build lists releases made after it, and opens the same page in the chosen version (falling back to its first page when that page did not exist then).
- **A notice on every page of an old version or of `next/`:** "You are viewing 0.1.0. The latest release is 0.2.0," linking to the same page there. The version a build belongs to is baked in at build time from `package.json`.
- **Locally,** where there is no `versions.json`, the menu shows only the current version and the notice is off.

### 3. What agents get per version

- Each release folder carries `llms.txt`, `manifest.json`, `DESIGN.md`, and the Markdown docs, with their links resolved within the folder, so an agent can be pointed at `/v0.1.0/llms.txt` and stay on that version.
- The root `llms.txt` is the newest release's, as ADR 038 asked.
- The manifest gains `links.site`: the versioned folder's address, empty until the first publish.

### 4. Links into the versioned docs

- `package.json` gains `homepage`, the site's address, which the generators read; a fork that changes it publishes to its own Pages site.
- Each changelog section links "Docs for this release" to `/v<version>/`, and its migration link points at the versioned folder's guide instead of the GitHub blob.
- The README and Start Here link the site; `datum-setup` tells an agent to read the docs for the version installed (the manifest's `release`).

### 5. Code and pipeline

- **No new pipeline stage:** publishing is a workflow, like releasing (ADR 041). The assembly logic (copy the agent files into the folder, resolve their links, update `versions.json`, write the redirect) is a `ds site` command in `cli/`, so it is tested like the rest; the workflow only builds, runs it, and pushes.
- **Workflows:** the Release workflow gains a publish job; a new Docs workflow rebuilds `next/` on each merge to main. Both use `contents: write` on `gh-pages` only. GitHub Pages must be turned on by the owner (Settings > Pages > Deploy from a branch, `gh-pages`).
- **CI** gains a check that `ds site` assembles a folder from the Storybook it already builds.

## Decisions for the owner

1. **Publish now, at `ben-averill.github.io/datum`** (1). The site becomes public before the Launch phase, without a domain; Launch adds one if wanted. The alternative builds all of this but leaves Pages off until Launch, so nothing is checked live until then.
2. **A write-once folder per release on a `gh-pages` branch, plus `next/` for main** (1). The alternative rebuilds every tag on each deploy (Pages artifact deploys replace the whole site), which slows with each release and depends on old tags still building.
3. **A version menu and an "old version" notice built on Storybook's addon API, with no dependency** (2). The alternatives are the semantic version addon (a dependency, and it builds every version itself) or Storybook composition refs (an iframe per version, and the host has no versions menu).
4. **Agent files in each release folder, and the newest `llms.txt` at the root** (3).
5. **Keep every release** (1). At 8.9 MB each, retention can wait until the site nears its 1 GB limit.

## If you approve

- **Code:** `ds site` with tests; the manager addon and the notice; `homepage` read by the changelog, the manifest, and `llms.txt`.
- **Workflows:** the publish job in the Release workflow, the Docs workflow for `next/`, a CI check; a backfill of 0.1.0.
- **Owner steps:** turn on GitHub Pages from `gh-pages`; then I run the backfill and check the live site with axe.
- **Docs:** AGENTS.md, the brief (Versioned docs, Launch), README, Start Here, `datum-setup`; an ADR.
- **No dependency** is added.

## Sources

- Arizona Digital, deploy versioned design system Storybook: https://github.com/az-digital/digital.arizona.edu/pull/80
- Upfluence, versioned Storybook docs: https://github.com/upfluence/oss-components/pull/766
- Storybook semantic version addon: https://storybook.js.org/addons/storybook-addon-semantic-version
- Storybook composition: https://storybook.js.org/docs/sharing/storybook-composition
- Tag-based snapshots instead of a hosted switcher: https://github.com/sovereignsquad/general-design-system/issues/454
- GitHub Pages limits: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
