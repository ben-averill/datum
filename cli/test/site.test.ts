// The docs site (ADR 043): a write-once folder per release, next/ rewritten, versions.json newest first, the root
// redirect and llms.txt following the newest release, and every link in a folder resolving inside it or to the
// repository at that version.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assembleVersion, checkFolder, prefixLinks, readVersions, relinkForSite } from '../src/lib/site.ts';

const REPO_URL = 'https://github.com/o/r';

/** A tiny project: llms.txt linking a docs page, a manifest, and a rule file that is not copied. */
function project(): string {
  const root = mkdtempSync(join(tmpdir(), 'datum-site-root-'));
  mkdirSync(join(root, 'packages/docs'), { recursive: true });
  mkdirSync(join(root, 'packages/manifest'), { recursive: true });
  writeFileSync(join(root, 'llms.txt'), '# Datum\n\n- [Button](packages/docs/button.md)\n- [Rules](AGENTS.md)\n- [Decisions](docs/decisions/)\n- [Manifest](packages/manifest/manifest.json)\n');
  writeFileSync(join(root, 'packages/docs/button.md'), '# Button\n\nSee [the guide](migration.md#v0.2.0) and [the spec](../../specs/button/button.spec.yaml).\n');
  writeFileSync(join(root, 'packages/docs/migration.md'), '# Migration guide\n');
  writeFileSync(join(root, 'packages/docs/GENERATED.md'), '# Generated\n');
  writeFileSync(join(root, 'packages/manifest/manifest.json'), '{}\n');
  return root;
}
function storybook(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'datum-site-sb-'));
  writeFileSync(join(dir, 'index.html'), `<!doctype html><title>${label}</title>`);
  return dir;
}
const site = () => mkdtempSync(join(tmpdir(), 'datum-site-'));

test('a release folder holds the Storybook build and the agent files, with links kept inside or sent to the tag', () => {
  const root = project();
  const s = site();
  const r = assembleVersion({ root, storybook: storybook('0.1.0'), site: s, version: '0.1.0', channel: 'release', repoUrl: REPO_URL });
  assert.equal(r.written, true);
  assert.ok(existsSync(join(s, 'v0.1.0/index.html')));
  assert.ok(!existsSync(join(s, 'v0.1.0/packages/docs/GENERATED.md')), 'GENERATED.md is for the repository');
  const llms = readFileSync(join(s, 'v0.1.0/llms.txt'), 'utf8');
  assert.match(llms, /\[Button\]\(packages\/docs\/button\.md\)/);
  assert.match(llms, /\[Rules\]\(https:\/\/github\.com\/o\/r\/blob\/v0\.1\.0\/AGENTS\.md\)/);
  assert.match(llms, /\[Decisions\]\(https:\/\/github\.com\/o\/r\/tree\/v0\.1\.0\/docs\/decisions\/\)/);
  const button = readFileSync(join(s, 'v0.1.0/packages/docs/button.md'), 'utf8');
  assert.match(button, /\[the guide\]\(migration\.md#v0\.2\.0\)/);
  assert.match(button, /\[the spec\]\(https:\/\/github\.com\/o\/r\/blob\/v0\.1\.0\/specs\/button\/button\.spec\.yaml\)/);
  assert.deepEqual(JSON.parse(readFileSync(join(s, 'v0.1.0/version.json'), 'utf8')), { version: '0.1.0', channel: 'release' });
  assert.deepEqual(checkFolder(join(s, 'v0.1.0'), 'v0.1.0'), []);
});

test('a release folder is written once; next/ is rewritten and links main', () => {
  const root = project();
  const s = site();
  assembleVersion({ root, storybook: storybook('first'), site: s, version: '0.1.0', channel: 'release', repoUrl: REPO_URL });
  const again = assembleVersion({ root, storybook: storybook('second'), site: s, version: '0.1.0', channel: 'release', repoUrl: REPO_URL });
  assert.equal(again.written, false);
  assert.equal(again.issues[0]!.severity, 'warning');
  assert.match(readFileSync(join(s, 'v0.1.0/index.html'), 'utf8'), /first/);

  assembleVersion({ root, storybook: storybook('next one'), site: s, version: '0.1.0', channel: 'next', repoUrl: REPO_URL });
  assembleVersion({ root, storybook: storybook('next two'), site: s, version: '0.1.0', channel: 'next', repoUrl: REPO_URL });
  assert.match(readFileSync(join(s, 'next/index.html'), 'utf8'), /next two/);
  assert.match(readFileSync(join(s, 'next/llms.txt'), 'utf8'), /blob\/main\/AGENTS\.md/);
  assert.deepEqual(readVersions(s), { latest: '0.1.0', versions: ['0.1.0'], next: true });
});

test('versions.json lists releases newest first, and the root follows the newest, even after a backfill', () => {
  const root = project();
  const s = site();
  assembleVersion({ root, storybook: storybook('a'), site: s, version: '0.10.0', channel: 'release', repoUrl: REPO_URL });
  assembleVersion({ root, storybook: storybook('b'), site: s, version: '0.2.0', channel: 'release', repoUrl: REPO_URL });
  assert.deepEqual(readVersions(s).versions, ['0.10.0', '0.2.0']);
  assert.equal(readVersions(s).latest, '0.10.0');
  assert.match(readFileSync(join(s, 'index.html'), 'utf8'), /url=v0\.10\.0\//);
  const llms = readFileSync(join(s, 'llms.txt'), 'utf8');
  assert.match(llms, /\[Button\]\(v0\.10\.0\/packages\/docs\/button\.md\)/);
  assert.match(llms, /\[Rules\]\(https:\/\/github\.com\/o\/r\/blob\/v0\.10\.0\/AGENTS\.md\)/);
});

test('a missing Storybook build fails without writing', () => {
  const s = site();
  const r = assembleVersion({ root: project(), storybook: mkdtempSync(join(tmpdir(), 'empty-')), site: s, version: '0.1.0', channel: 'release', repoUrl: REPO_URL });
  assert.equal(r.written, false);
  assert.equal(r.issues[0]!.severity, 'error');
  assert.ok(!existsSync(join(s, 'v0.1.0')));
});

test('a broken link in a folder is named', () => {
  const s = site();
  mkdirSync(join(s, 'v1'));
  writeFileSync(join(s, 'v1/index.html'), '');
  writeFileSync(join(s, 'v1/llms.txt'), '- [Gone](packages/docs/gone.md)\n- [Web](https://example.com)\n');
  assert.deepEqual(checkFolder(join(s, 'v1'), 'v1').map((i) => i.field), ['packages/docs/gone.md']);
});

test('link rewriting leaves URLs and anchors alone', () => {
  assert.equal(relinkForSite('[a](https://x.y) [b](#c)', 'llms.txt', new Set(), REPO_URL, 'main'), '[a](https://x.y) [b](#c)');
  assert.equal(prefixLinks('[a](b.md) [c](https://d) [e](#f)', 'v1'), '[a](v1/b.md) [c](https://d) [e](#f)');
});
