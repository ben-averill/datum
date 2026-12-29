# ADR 043: Versioned docs, one write-once folder per release on GitHub Pages

- Date: 2026-12-28
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-28, Ben Averill)

## Context

The brief asks: "Versioned docs: docs are published per release so consumers can view the version they use, not only the latest." ADR 038 left a follow-up to copy `llms.txt` to the site root once Storybook is deployed. ADR 041 tags each release and creates a GitHub Release.

- Nothing was deployed: CI built Storybook and threw it away, and GitHub Pages was off. The repository is public.
- The Markdown docs, `llms.txt`, the manifest, and DESIGN.md are committed, so each tag already holds that release's generated pages.
- A Storybook build is 8.9 MB (119 files); GitHub Pages allows 1 GB per site.
- Storybook has no versioned docs of its own. Its composition `refs` show a versions menu only for a composed Storybook, and the semantic version addon is a dependency that rebuilds every version.

The proposal, `docs/proposals/m7-versioned-docs.md`, was approved as written.

## Decision

1. **The site** is GitHub Pages at `https://ben-averill.github.io/datum/`, served from the `gh-pages` branch, published now, before the Launch phase, without a domain. `package.json`'s `homepage` holds the address; a fork changes it to publish its own.
2. **One folder per release, written once:** `v<version>/` holds that release's Storybook build and its agent files (`llms.txt`, DESIGN.md and each brand's, the manifest, the Markdown docs, the token and icon data). Each Markdown link stays inside the folder when it names a copied file, and otherwise points at the repository at the release's tag. `next/` is main, rewritten on every merge. The site root holds `versions.json` (every release, newest first, the newest, and whether `next/` exists), a redirect to the newest release, the newest release's `llms.txt` (ADR 038's follow-up), and `.nojekyll`. Each folder has a `version.json` saying what it is.
3. **`ds site [site-dir] [--next]`** (`cli/src/lib/site.ts`) assembles a folder into a checkout of `gh-pages` and rewrites the root files; it never touches another folder, and leaves a release folder that already exists as published. `--check` assembles a folder in a temporary site and fails on any link that resolves to nothing; CI runs it after building Storybook. It is a command, not a pipeline stage, like `ds release`.
4. **Workflows:** the Docs workflow (`.github/workflows/docs.yml`) publishes `next/` on each push to main, and `v<version>/` when the Release workflow calls it after tagging, or when started by hand with a version to backfill a tag. It builds Storybook from that tag's own checkout and runs `ds site` from main, then pushes `gh-pages`. One publish runs at a time.
5. **Moving between versions:** a Version menu in the Storybook toolbar (`storybook/.storybook/manager.ts`, Storybook's addon API, no dependency) lists `next/` and every release from `../versions.json`, read at runtime so an old build lists newer releases, and opens the same page in the chosen version, or its first page when the page did not exist there. An old release or `next/` shows a sidebar notification naming the latest release, which opens the same page there. Locally, with no `versions.json`, neither shows. Builds made before this ADR, such as 0.1.0's, have neither, but the newer versions list them.
6. **Links:** each changelog section starts with "Docs for this release" linking its folder; its migration link stays on GitHub, where the guide's anchors render. The manifest gains `links.site` and `llms.txt` a line naming the site. The README, Start Here, and `datum-setup` point readers at the docs for their version.
7. **Every release is kept** until the site nears its 1 GB limit.

## Alternatives considered

- **Leave Pages off until Launch:** nothing would be checked live until then, and the Release workflow's publish step would go untested.
- **Rebuild every tag on each deploy** (a Pages artifact deploy replaces the whole site): it slows with each release and depends on old tags still building with today's runners.
- **The semantic version addon or Storybook composition:** a dependency that builds every version, or an iframe per version with no menu on the host.
- **Tags only, no hosted site:** the Markdown docs are already versioned that way, but designers and engineers read Storybook, not the repository.

## Consequences

- A release now also publishes its docs, with no step for the owner after merging.
- The site is public at a github.io address; the name and domain question stays open for Launch, which can add a custom domain without moving any folder.
- GitHub Pages must be turned on once (Settings > Pages > Deploy from a branch, `gh-pages`). 0.1.0 is backfilled by starting the Docs workflow with version 0.1.0.
- A release folder is immutable: a fix to old docs is a new release.

## Links

- Proposal: `docs/proposals/m7-versioned-docs.md`
- ADR 033 (docs), ADR 038 (manifest and `llms.txt`), ADR 041 (versioning), ADR 042 (migration guide)
- Brief: Versioned docs; Launch
- Code: `cli/src/lib/site.ts`, `cli/src/commands/site.ts`, `storybook/.storybook/manager.ts`, `.github/workflows/docs.yml`, `.github/workflows/release.yml`
