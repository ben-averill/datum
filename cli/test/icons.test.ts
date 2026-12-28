import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { validateIcons } from '../src/stages/validate-icons.ts';
import { buildIcons, checkIcons, writeIcons } from '../src/stages/build-icons.ts';
import { runIconAdd } from '../src/commands/icon.ts';
import { ICONS_FILE, ICONS_PACKAGE, lucide, suggestMirror } from '../src/lib/icons.ts';
import type { IconPackage } from '../src/lib/icon-package-types.ts';
import { REPO, fixture, edit } from './helpers.ts';
import { packageVersion } from '../src/lib/release.ts';

const errors = (dir: string) => validateIcons(dir).issues.filter((i) => i.severity === 'error');

/** A project copy with the real icon set. */
function withIcons(): string {
  const dir = fixture();
  cpSync(join(REPO, 'icons'), join(dir, 'icons'), { recursive: true });
  return dir;
}

/** Runs ds icon add without printing, and returns its exit code. */
function add(dir: string, names: string[], mirror?: boolean): number {
  const log = console.log;
  console.log = () => {};
  try {
    return runIconAdd(dir, names, { json: false, mirror });
  } finally {
    console.log = log;
  }
}

test('the real icon set names only current Lucide glyphs', () => {
  const result = validateIcons(REPO);
  assert.equal(result.present, true);
  assert.deepEqual(result.issues, []);
});

test('the committed icon package matches the icon set', () => {
  const set = validateIcons(REPO).set!;
  assert.deepEqual(checkIcons(REPO, buildIcons(set, packageVersion(REPO))), []);
});

test('a glyph mirrors when its name points along the line of text', () => {
  for (const name of ['arrow-right', 'chevron-left', 'chevron-first', 'undo-2', 'redo', 'reply-all', 'log-out', 'log-in', 'send']) assert.equal(suggestMirror(name).mirror, true, name);
  for (const name of ['arrow-up', 'chevron-down', 'check', 'x', 'settings', 'triangle', 'send-to-back', 'fast-forward', 'skip-back', 'step-forward']) assert.equal(suggestMirror(name).mirror, false, name);
  assert.match(suggestMirror('arrow-right').reason, /"right"/);
  assert.match(suggestMirror('skip-forward').reason, /media transport control/);
});

test('an old Lucide name is reported with the name that replaced it', () => {
  const dir = withIcons();
  edit(dir, ICONS_FILE, '  house: { mirror: false }', '  home: { mirror: false }');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'icons.home');
  assert.match(issue?.expected ?? '', /home is an old name for house/);
  assert.equal(issue?.fix, 'use house');
  assert.ok(issue?.line);
});

test('an unknown name is reported with the closest Lucide names', () => {
  const dir = withIcons();
  edit(dir, ICONS_FILE, '  arrow-right:', '  arow-right:');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'icons.arow-right');
  assert.match(issue?.expected ?? '', new RegExp(`a glyph in Lucide ${lucide().version.replaceAll('.', '\\.')}`));
  assert.match(issue?.fix ?? '', /such as arrow-right,/);
});

test('every glyph states whether it mirrors', () => {
  const dir = withIcons();
  edit(dir, ICONS_FILE, '  x: { mirror: false }', '  x: {}');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'icons.x.mirror');
  assert.match(issue?.fix ?? '', /add "mirror"/);
});

test('ds icon add inserts in order with the judged mirror flag, and rebuilds the package', () => {
  const dir = withIcons();
  assert.equal(add(dir, ['arrow-up', 'chevron-first', 'x']), 0);
  const text = readFileSync(join(dir, ICONS_FILE), 'utf8');
  assert.match(text, /^# Source of truth for the icon set/, 'keeps the header comment');
  assert.match(text, /  arrow-right: \{ mirror: true \}\n  arrow-up: \{ mirror: false \}\n/);
  assert.match(text, /  chevron-down: \{ mirror: false \}\n  chevron-first: \{ mirror: true \}\n/);
  const pkg = JSON.parse(readFileSync(join(dir, ICONS_PACKAGE, 'icons.json'), 'utf8')) as IconPackage;
  assert.deepEqual(pkg.icons.map((i) => i.name), [...pkg.icons.map((i) => i.name)].sort());
  assert.ok(pkg.icons.find((i) => i.name === 'arrow-up')?.nodes.length);
  assert.equal(readFileSync(join(dir, ICONS_PACKAGE, 'LICENSE'), 'utf8'), lucide().licenseText);
});

test('--mirror and --no-mirror override the judged flag', () => {
  const dir = withIcons();
  assert.equal(add(dir, ['send-horizontal'], false), 0);
  assert.equal(add(dir, ['quote'], true), 0);
  const set = validateIcons(dir).set!;
  assert.equal(set.icons['send-horizontal']?.mirror, false);
  assert.equal(set.icons['quote']?.mirror, true);
});

test('ds icon add writes nothing when any name fails', () => {
  const dir = withIcons();
  const before = readFileSync(join(dir, ICONS_FILE), 'utf8');
  assert.equal(add(dir, ['arrow-up', 'alert-circle']), 1);
  assert.equal(readFileSync(join(dir, ICONS_FILE), 'utf8'), before);
  assert.equal(existsSync(join(dir, ICONS_PACKAGE)), false);
});

test('ds build --check reports a hand-edited icon package', () => {
  const dir = withIcons();
  const files = buildIcons(validateIcons(dir).set!);
  writeIcons(dir, files);
  assert.deepEqual(checkIcons(dir, files), []);
  const json = join(dir, ICONS_PACKAGE, 'icons.json');
  writeFileSync(json, readFileSync(json, 'utf8').replace('"mirror": true', '"mirror": false'));
  const [issue] = checkIcons(dir, files);
  assert.equal(issue?.file, `${ICONS_PACKAGE}/icons.json`);
  assert.match(issue?.expected ?? '', /to match icons\/icons\.yaml and the pinned Lucide release/);
});
