// ds release (ADR 041): cuts a release. It compares the current API with the newest snapshot in releases/,
// computes the version (raisable with --bump and --reason, never lowered), writes it to package.json, rebuilds every
// package so each carries it, and writes the snapshot and the changelog section. --check holds the releases to
// what ds release writes; --notes <version> prints a release's changelog section, for the Release workflow.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';
import type { Level } from '../lib/release.ts';
import { CHANGELOG, CHANGELOG_HEADER, bumpFor, changelogSection, compareApis, currentApi, defaultPermutation, highest, nextVersion, packageVersion, readSnapshot, releaseFile, releaseIssues, releasedVersions, sectionOf, siteUrlOf, writeLockVersion } from '../lib/release.ts';
import { changedSince, isGitRepo, lastCommitTouching, mergedPullsSince } from '../lib/git.ts';
import { readPipeline } from '../lib/pipeline-file.ts';
import { repoUrlOf } from '../lib/skills.ts';
import { writeOutput } from '../lib/outputs.ts';
import { runBuild } from './build.ts';
import { runGenerate } from './generate.ts';
import { runAnalyze } from './analyze.ts';

const LEVELS: Level[] = ['patch', 'minor', 'major'];

export interface ReleaseOptions {
  json: boolean;
  check?: boolean;
  notes?: string;
  bump?: string;
  reason?: string;
  /** For tests: the release date, YYYY-MM-DD. */
  date?: string;
}

function report(opts: ReleaseOptions, issues: Issue[], done: string): number {
  const ok = !hasErrors(issues);
  if (opts.json) console.log(JSON.stringify({ ok, summary: summarize(issues), issues }, null, 2));
  else {
    for (const i of issues) console.log(formatIssue(i));
    console.log(ok ? `ds release: ${done}` : `ds release: failed (${summarize(issues)})`);
  }
  return ok ? 0 : 1;
}

/** The output paths a patch release can come from: every implemented output stage's paths. */
function outputPaths(root: string): string[] {
  return readPipeline(root).stages.filter((s) => s.kind === 'output' && s.status === 'implemented').flatMap((s) => s.paths ?? []).filter((p) => !p.includes('://') && !p.startsWith('storybook'));
}

export async function runRelease(root: string, opts: ReleaseOptions): Promise<number> {
  if (opts.notes) {
    const section = sectionOf(readFileSync(join(root, CHANGELOG), 'utf8'), opts.notes);
    if (!section) return report(opts, [{ severity: 'error', file: CHANGELOG, field: opts.notes, expected: `a section for ${opts.notes}`, fix: 'name a released version' }], '');
    process.stdout.write(section);
    return 0;
  }
  if (opts.check) return report(opts, releaseIssues(root), `checked ${releasedVersions(root).length} release(s); package.json is at ${packageVersion(root)}`);

  const issues = releaseIssues(root);
  if (opts.bump && !LEVELS.includes(opts.bump as Level)) issues.push({ severity: 'error', file: '', field: '--bump', expected: 'patch, minor, or major', fix: 'pass one of those' });
  if (opts.bump && !opts.reason) issues.push({ severity: 'error', file: '', field: '--reason', expected: 'a reason for raising the bump, for the changelog', fix: 'add --reason "..."' });
  if (hasErrors(issues)) return report(opts, issues, '');

  // The outputs must match the sources before the API is read from them.
  if (await runBuild(root, { json: false }) !== 0 || await runGenerate(root, undefined, { json: false }) !== 0) {
    return report(opts, [{ severity: 'error', file: '', field: '', expected: 'ds build and ds generate to pass', fix: 'fix what they report, then run ds release again' }], '');
  }
  const date = opts.date ?? new Date().toISOString().slice(0, 10);
  const versions = releasedVersions(root);
  const latest = versions.at(-1);
  const repoUrl = repoUrlOf(root);
  let version: string;
  let section: string;
  if (!latest) {
    version = '0.1.0';
    section = changelogSection({ version, date, changes: [], first: currentApi(root), pulls: mergedPullsSince(root, null), repoUrl, siteUrl: siteUrlOf(root) });
  } else {
    const since = isGitRepo(root) ? lastCommitTouching(root, releaseFile(latest)) : null;
    const changes = compareApis(readSnapshot(root, latest), currentApi(root), defaultPermutation(root));
    const outputsChanged = since ? changedSince(root, since, outputPaths(root)).length : 0;
    const computed = highest(changes.map((c) => c.level)) ?? (outputsChanged ? 'patch' : undefined);
    if (!computed && !opts.bump) return report(opts, [{ severity: 'error', file: releaseFile(latest), field: '', expected: `a change to release since ${latest}`, fix: 'there is nothing to release yet' }], '');
    const level = bumpFor(latest, computed ?? 'patch');
    const raised = opts.bump as Level | undefined;
    if (raised && LEVELS.indexOf(raised) < LEVELS.indexOf(level)) {
      return report(opts, [{ severity: 'error', file: '', field: '--bump', expected: `at least ${level}, which the changes need`, fix: `drop --bump, or pass ${level} or higher` }], '');
    }
    const bump = raised ?? level;
    version = nextVersion(latest, bump);
    section = changelogSection({ version, date, bump, reason: raised && raised !== level ? opts.reason : undefined, changes, pulls: mergedPullsSince(root, since), repoUrl, siteUrl: siteUrlOf(root), outputsChanged });
  }

  const pkgFile = join(root, 'package.json');
  writeFileSync(pkgFile, readFileSync(pkgFile, 'utf8').replace(/"version": "[^"]*"/, `"version": "${version}"`));
  writeLockVersion(root, version);
  if (await runBuild(root, { json: false }) !== 0 || await runGenerate(root, undefined, { json: false }) !== 0) {
    return report(opts, [{ severity: 'error', file: 'package.json', field: 'version', expected: `the packages to rebuild at ${version}`, fix: 'fix what ds build or ds generate reports' }], '');
  }
  writeOutput(join(root, releaseFile(version)), JSON.stringify(currentApi(root, version, date), null, 2) + '\n');
  let changelog = '';
  try { changelog = readFileSync(join(root, CHANGELOG), 'utf8').replace(/\r\n/g, '\n'); } catch { /* the first release */ }
  const rest = changelog.includes('\n## ') ? changelog.slice(changelog.indexOf('\n## ') + 1) : '';
  writeOutput(join(root, CHANGELOG), `${CHANGELOG_HEADER}\n${section}${rest ? `\n${rest}` : ''}`);
  runAnalyze(root, { json: false, check: false });
  return report(opts, [], `released ${version}: wrote package.json, ${releaseFile(version)}, ${CHANGELOG}, and every package at ${version}. Commit on a release/v${version} branch and open a pull request; the Release workflow tags it on merge.`);
}
