// The docs site (ADR 043): one folder per release on the gh-pages branch, written once, plus next/ for main.
// assembleVersion copies a Storybook build and the agent files (llms.txt, DESIGN.md, the manifest, the Markdown
// docs, the token and icon data) into the version's folder, with each Markdown link either kept inside the folder
// or pointed at the repository at that version. It then rewrites versions.json, the root redirect to the newest
// release, and the root llms.txt (ADR 038's follow-up). It never touches another release's folder.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import type { Issue } from './issues.ts';
import { compareVersions } from './release.ts';

export const VERSIONS_FILE = 'versions.json';
export const NEXT_DIR = 'next';
export const VERSION_FILE = 'version.json';

export type Channel = 'release' | 'next';

/** versions.json: every published release, newest first, the newest, and whether next/ exists. */
export interface SiteVersions {
  latest?: string;
  versions: string[];
  next: boolean;
}

/** A version folder's version.json: what it is, for the version menu. */
export interface FolderVersion {
  version: string;
  channel: Channel;
}

export const folderOf = (version: string, channel: Channel) => (channel === 'next' ? NEXT_DIR : `v${version}`);

/** The agent files copied into each folder, by their path from the repo root, as llms.txt links them. */
export function agentFiles(root: string): string[] {
  const listed = (dir: string, keep: (f: string) => boolean) =>
    existsSync(join(root, dir)) ? readdirSync(join(root, dir)).filter(keep).map((f) => `${dir}/${f}`) : [];
  const brands = existsSync(join(root, 'packages/design'))
    ? readdirSync(join(root, 'packages/design')).filter((b) => existsSync(join(root, 'packages/design', b, 'DESIGN.md'))).map((b) => `packages/design/${b}/DESIGN.md`)
    : [];
  return [
    'llms.txt',
    'DESIGN.md',
    'packages/manifest/manifest.json',
    'packages/tokens/explorer.json',
    'packages/icons/icons.json',
    ...listed('packages/docs', (f) => f.endsWith('.md') && f !== 'GENERATED.md'),
    ...brands,
  ].filter((f) => existsSync(join(root, f)));
}

/**
 * A Markdown file's links, for its place in a version folder: a link to a copied file stays relative; any other
 * repository path points at the repository at `ref` (the release's tag, or main for next/).
 */
export function relinkForSite(content: string, from: string, copied: Set<string>, repoUrl: string, ref: string): string {
  return content.replace(/\]\(([^)\s]+)\)/g, (whole, target: string) => {
    if (/^[a-z]+:/.test(target) || target.startsWith('#')) return whole;
    const [path, hash] = target.split('#');
    const resolved = posix.normalize(posix.join(posix.dirname(from), path!));
    if (copied.has(resolved)) return whole;
    if (!repoUrl) return whole;
    const kind = target.endsWith('/') ? 'tree' : 'blob';
    return `](${repoUrl}/${kind}/${ref}/${resolved.replace(/\/$/, '')}${target.endsWith('/') ? '/' : ''}${hash ? `#${hash}` : ''})`;
  });
}

/** Relative links in a file one folder down, as they read from the site root (for the root llms.txt). */
export const prefixLinks = (content: string, folder: string) =>
  content.replace(/\]\(([^)\s]+)\)/g, (whole, target: string) => (/^[a-z]+:/.test(target) || target.startsWith('#') ? whole : `](${folder}/${target})`));

export function readVersions(site: string): SiteVersions {
  const file = join(site, VERSIONS_FILE);
  if (!existsSync(file)) return { versions: [], next: false };
  const v = JSON.parse(readFileSync(file, 'utf8')) as Partial<SiteVersions>;
  return { latest: v.latest, versions: v.versions ?? [], next: !!v.next };
}

/** The root page: a redirect to the newest release, or a placeholder before the first one. */
export function rootIndex(latest: string | undefined, repoUrl: string): string {
  const repo = repoUrl ? `<p><a href="${repoUrl}">The repository</a></p>` : '';
  if (!latest) return `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Datum</title></head>\n<body><main><h1>Datum</h1><p>The versioned docs are published here with each release.</p>${repo}</main></body>\n</html>\n`;
  const to = `v${latest}/`;
  return `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Datum ${latest}</title><meta http-equiv="refresh" content="0; url=${to}"><link rel="canonical" href="${to}"></head>\n<body><main><h1>Datum</h1><p>The latest release is <a href="${to}">${latest}</a>.</p>${repo}</main></body>\n</html>\n`;
}

export interface AssembleInput {
  root: string;
  /** The Storybook build (storybook build's output folder). */
  storybook: string;
  /** A checkout of the gh-pages branch. */
  site: string;
  version: string;
  channel: Channel;
  repoUrl: string;
}

export interface AssembleResult {
  folder: string;
  written: boolean;
  issues: Issue[];
  versions: SiteVersions;
}

export function assembleVersion(i: AssembleInput): AssembleResult {
  const folder = folderOf(i.version, i.channel);
  const dest = join(i.site, folder);
  const issues: Issue[] = [];
  const versions = readVersions(i.site);
  if (!existsSync(join(i.storybook, 'index.html'))) {
    issues.push({ severity: 'error', file: i.storybook, field: 'index.html', expected: 'a Storybook build', fix: 'run npm run build-storybook first, or pass --storybook <dir>' });
    return { folder, written: false, issues, versions };
  }
  if (i.channel === 'release' && existsSync(dest)) {
    // Release folders are written once; a second run (a retried workflow) leaves it as published.
    issues.push({ severity: 'warning', file: `${folder}/`, field: 'folder', expected: 'a release not yet published', fix: 'nothing to do: a release folder is never rewritten' });
    return { folder, written: false, issues, versions };
  }
  rmSync(dest, { recursive: true, force: true });
  cpSync(i.storybook, dest, { recursive: true });
  const files = agentFiles(i.root);
  const copied = new Set(files);
  const ref = i.channel === 'next' ? 'main' : `v${i.version}`;
  for (const f of files) {
    const out = join(dest, f);
    mkdirSync(dirname(out), { recursive: true });
    const content = readFileSync(join(i.root, f), 'utf8');
    writeFileSync(out, f.endsWith('.md') || f.endsWith('.txt') ? relinkForSite(content, f, copied, i.repoUrl, ref) : content);
  }
  writeFileSync(join(dest, VERSION_FILE), `${JSON.stringify({ version: i.version, channel: i.channel } satisfies FolderVersion, null, 2)}\n`);

  if (i.channel === 'release' && !versions.versions.includes(i.version)) versions.versions.push(i.version);
  versions.versions.sort(compareVersions).reverse();
  versions.latest = versions.versions[0];
  if (i.channel === 'next') versions.next = true;
  writeSiteRoot(i.site, versions, i.repoUrl);
  return { folder, written: true, issues, versions };
}

/** versions.json, the root redirect, the root llms.txt, and .nojekyll (so folders starting with _ are served). */
export function writeSiteRoot(site: string, versions: SiteVersions, repoUrl: string): void {
  writeFileSync(join(site, VERSIONS_FILE), `${JSON.stringify(versions, null, 2)}\n`);
  writeFileSync(join(site, 'index.html'), rootIndex(versions.latest, repoUrl));
  writeFileSync(join(site, '.nojekyll'), '');
  const latestLlms = versions.latest ? join(site, `v${versions.latest}`, 'llms.txt') : '';
  if (latestLlms && existsSync(latestLlms)) writeFileSync(join(site, 'llms.txt'), prefixLinks(readFileSync(latestLlms, 'utf8'), `v${versions.latest}`));
}

/** Every relative link in a folder's Markdown and llms.txt resolves to a file inside the folder. */
export function checkFolder(dir: string, label: string): Issue[] {
  const issues: Issue[] = [];
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  for (const file of walk(dir).filter((f) => f.endsWith('.md') || f.endsWith('llms.txt'))) {
    const rel = file.slice(dir.length + 1).replaceAll('\\', '/');
    for (const m of readFileSync(file, 'utf8').matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1]!;
      if (/^[a-z]+:/.test(target) || target.startsWith('#')) continue;
      const resolved = posix.normalize(posix.join(posix.dirname(rel), target.split('#')[0]!));
      if (!existsSync(join(dir, resolved))) issues.push({ severity: 'error', file: `${label}/${rel}`, field: target, expected: 'a file in the version folder or a repository URL', fix: 'copy the file into the folder (agentFiles in cli/src/lib/site.ts) or let relinkForSite point it at the repository' });
    }
  }
  if (!existsSync(join(dir, 'index.html'))) issues.push({ severity: 'error', file: `${label}/index.html`, field: 'index.html', expected: 'the Storybook build', fix: 'build Storybook into the folder' });
  return issues;
}
