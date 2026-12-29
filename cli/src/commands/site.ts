// ds site (ADR 043): writes this checkout's docs into a checkout of the gh-pages branch: the Storybook build and
// the agent files in v<version>/ (written once per release) or next/ (main, with --next), then versions.json, the
// root redirect, and the root llms.txt. The Release and Docs workflows build Storybook, run it, and push. --check
// assembles a folder in a temporary site and checks every link in it, as CI does.

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';
import { UNRELEASED, packageVersion } from '../lib/release.ts';
import { repoUrlOf } from '../lib/skills.ts';
import { assembleVersion, checkFolder, folderOf } from '../lib/site.ts';
import type { Channel } from '../lib/site.ts';

export interface SiteOptions {
  json: boolean;
  check?: boolean;
  next?: boolean;
  storybook?: string;
}

export function runSite(root: string, siteDir: string | undefined, opts: SiteOptions): number {
  const channel: Channel = opts.next ? 'next' : 'release';
  const version = packageVersion(root);
  const issues: Issue[] = [];
  const report = (done: string) => {
    const ok = !hasErrors(issues);
    if (opts.json) console.log(JSON.stringify({ ok, summary: summarize(issues), issues }, null, 2));
    else {
      for (const i of issues) console.log(formatIssue(i));
      console.log(ok ? `ds site: ${done}` : `ds site: failed (${summarize(issues)})`);
    }
    return ok ? 0 : 1;
  };
  if (channel === 'release' && version === UNRELEASED) {
    issues.push({ severity: 'error', file: 'package.json', field: 'version', expected: 'a released version', fix: 'publish next/ with --next, or cut a release with ds release' });
    return report('');
  }
  if (!opts.check && !siteDir) {
    issues.push({ severity: 'error', file: '', field: '<site-dir>', expected: 'a checkout of the gh-pages branch', fix: 'pass its path: ds site <site-dir>, or --check' });
    return report('');
  }
  const site = opts.check ? mkdtempSync(join(tmpdir(), 'datum-site-')) : resolve(siteDir!);
  const result = assembleVersion({ root, storybook: resolve(root, opts.storybook ?? 'storybook-static'), site, version, channel, repoUrl: repoUrlOf(root) });
  issues.push(...result.issues);
  if (result.written) issues.push(...checkFolder(join(site, result.folder), result.folder));
  const what = `${folderOf(version, channel)}/`;
  return report(opts.check ? `assembled ${what} and checked its links` : result.written ? `wrote ${what}; latest is ${result.versions.latest ?? 'none yet'}` : `${what} is already published; left as is`);
}
