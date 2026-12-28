// Releases (ADR 041): the bump each API change needs, the 0.x step down, the next version, the changelog section,
// and what ds validate and ds release --check hold the releases to.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Api } from '../src/lib/release.ts';
import { bumpFor, changelogSection, compareApis, currentApi, highest, nextVersion, releaseIssues, sectionOf, writeLockVersion } from '../src/lib/release.ts';
import { REPO, fixture } from './helpers.ts';

const base = (): Api => ({
  version: '0.1.0',
  date: '2026-12-28',
  components: { button: { props: { emphasis: { type: "'primary' | 'secondary'", default: 'primary', required: false }, label: { type: 'string', required: true } }, events: ['onPress'], states: ['hover', 'disabled'] } },
  tokens: { 'color.text.default': { type: 'color', value: { 'brand-a.theme-light': '#111111', 'brand-a.theme-dark': '#eeeeee' } }, 'space.md': { type: 'dimension', value: '16px' } },
  icons: { plus: { mirror: false } },
  skills: ['datum-setup'],
});
const levels = (a: Api, b: Api) => compareApis(a, b, 'brand-a.theme-light').map((c) => `${c.level}: ${c.text}`);
const edit = (f: (api: Api) => void) => { const api = base(); f(api); return api; };

test('anything removed or made incompatible is major', () => {
  assert.deepEqual(levels(base(), edit((a) => { delete a.components.button; })), ['major: Component `button` removed.']);
  assert.deepEqual(levels(base(), edit((a) => { delete a.components.button!.props.label; })), ['major: button: prop `label` removed.']);
  assert.deepEqual(levels(base(), edit((a) => { a.components.button!.props.emphasis!.type = "'primary'"; })), ['major: button: prop `emphasis` value `secondary` removed.']);
  assert.deepEqual(levels(base(), edit((a) => { a.components.button!.props.label!.type = 'number'; })), ['major: button: prop `label` type changed from `string` to `number`.']);
  assert.deepEqual(levels(base(), edit((a) => { a.components.button!.props.emphasis!.default = 'secondary'; })), ['major: button: prop `emphasis` default changed from `primary` to `secondary`.']);
  assert.deepEqual(levels(base(), edit((a) => { a.components.button!.props.emphasis!.required = true; })), ['major: button: prop `emphasis` is now required.']);
  assert.deepEqual(levels(base(), edit((a) => { a.components.button!.props.tone = { type: 'string', required: true }; })), ['major: button: prop `tone` added, and required.']);
  assert.deepEqual(levels(base(), edit((a) => { a.components.button!.events = []; })), ['major: button: event `onPress` removed.']);
  assert.deepEqual(levels(base(), edit((a) => { delete a.tokens['space.md']; })), ['major: Token `space.md` removed.']);
  assert.deepEqual(levels(base(), edit((a) => { a.tokens['space.md']!.type = 'number'; })), ['major: Token `space.md` type changed from dimension to number.']);
  assert.deepEqual(levels(base(), edit((a) => { a.icons = {}; })), ['major: Icon `plus` removed.']);
  assert.deepEqual(levels(base(), edit((a) => { a.skills = []; })), ['major: Skill `datum-setup` removed.']);
});

test('anything added is minor', () => {
  assert.deepEqual(levels(base(), edit((a) => { a.components.icon = { props: {}, events: [], states: [] }; })), ['minor: Component `icon` added.']);
  assert.deepEqual(levels(base(), edit((a) => { a.components.button!.props.size = { type: "'sm' | 'md'", default: 'md', required: false }; })), ['minor: button: prop `size` added.']);
  assert.deepEqual(levels(base(), edit((a) => { a.components.button!.props.emphasis!.type = "'primary' | 'secondary' | 'tertiary'"; })), ['minor: button: prop `emphasis` value `tertiary` added.']);
  assert.deepEqual(levels(base(), edit((a) => { a.components.button!.states.push('pressed'); })), ['minor: button: state `pressed` added.']);
  assert.deepEqual(levels(base(), edit((a) => { a.tokens['space.lg'] = { type: 'dimension', value: '24px' }; })), ['minor: Token `space.lg` added.']);
  assert.deepEqual(levels(base(), edit((a) => { a.icons.minus = { mirror: false }; })), ['minor: Icon `minus` added.']);
  assert.deepEqual(levels(base(), edit((a) => { a.skills.push('datum-forms'); })), ['minor: Skill `datum-forms` added.']);
});

test('a token value or mirror flag is a patch, with the default context\'s values', () => {
  assert.deepEqual(levels(base(), edit((a) => { a.tokens['color.text.default']!.value = { 'brand-a.theme-light': '#000000', 'brand-a.theme-dark': '#eeeeee' }; })), ['patch: Token `color.text.default` value changed, from `#111111` to `#000000`.']);
  assert.deepEqual(levels(base(), edit((a) => { a.icons.plus!.mirror = true; })), ['patch: Icon `plus` now mirrors in right-to-left layouts.']);
  assert.deepEqual(levels(base(), base()), [], 'no change, no entries');
});

test('the bump is the highest level, a step lower before 1.0, never below patch', () => {
  assert.equal(highest(['patch', 'major', 'minor']), 'major');
  assert.equal(highest([]), undefined);
  assert.equal(bumpFor('0.3.1', 'major'), 'minor');
  assert.equal(bumpFor('0.3.1', 'minor'), 'patch');
  assert.equal(bumpFor('0.3.1', 'patch'), 'patch');
  assert.equal(bumpFor('1.2.0', 'major'), 'major');
  assert.equal(nextVersion('0.3.1', 'minor'), '0.4.0');
  assert.equal(nextVersion('0.3.1', 'patch'), '0.3.2');
  assert.equal(nextVersion('1.2.3', 'major'), '2.0.0');
});

test('the changelog section names each change under its heading, with the pull requests', () => {
  const changes = compareApis(base(), edit((a) => { delete a.components.button!.props.label; a.icons.minus = { mirror: false }; }));
  const section = changelogSection({ version: '0.2.0', date: '2027-01-05', bump: 'minor', changes, pulls: [{ number: 80, title: 'Add Input' }], repoUrl: 'https://github.com/o/r' });
  assert.equal(section, [
    '## 0.2.0 (2027-01-05)', '', 'A minor release, from the API changes below.', '',
    '### Removed', '', '- button: prop `label` removed.', '',
    'How to migrate: [the migration guide](https://github.com/o/r/blob/v0.2.0/packages/docs/migration.md#v0.2.0).', '',
    '### Added', '', '- Icon `minus` added.', '',
    '### Pull requests', '', '- Add Input ([#80](https://github.com/o/r/pull/80))', '',
  ].join('\n'));
  assert.match(changelogSection({ version: '0.2.1', date: 'd', bump: 'minor', reason: 'the new focus ring is visible', changes: [], pulls: [], repoUrl: '' }), /raised by the owner: the new focus ring is visible/);
  assert.equal(sectionOf(`# Changelog\n\n${section}\n## 0.1.0 (x)\n\nFirst release.\n`, '0.1.0'), '## 0.1.0 (x)\n\nFirst release.\n');
});

test('the version, the snapshots, and the changelog must agree', () => {
  assert.deepEqual(releaseIssues(REPO), [], 'the repository agrees');
  const dir = fixture();
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'x', version: '0.2.0' }));
  assert.ok(releaseIssues(dir).some((i) => i.field === 'version' && /newest release, 0\.0\.0/.test(i.expected)), 'a version set by hand, with no snapshot');
  mkdirSync(join(dir, 'releases'));
  writeFileSync(join(dir, 'releases/0.2.0.json'), JSON.stringify({ ...base(), version: '0.2.0' }));
  assert.ok(releaseIssues(dir).some((i) => i.file === 'CHANGELOG.md'), 'each release needs a changelog section');
  writeFileSync(join(dir, 'CHANGELOG.md'), '# Changelog\n\n## 0.2.0 (2027-01-05)\n\nFirst release.\n');
  assert.deepEqual(releaseIssues(dir), []);
  writeFileSync(join(dir, 'releases/0.2.0.json'), JSON.stringify({ version: '0.2.0' }));
  assert.ok(releaseIssues(dir).some((i) => i.file === 'releases/0.2.0.json'), 'a hand-edited snapshot');
});

test("the repository's API reads from its generated packages", () => {
  const api = currentApi(REPO);
  assert.ok(api.components.button?.props.label?.required);
  assert.ok(Object.keys(api.tokens).length > 50 && Object.keys(api.tokens).every((p) => !p.startsWith('palette.')), 'bindable tokens only');
  assert.deepEqual(api.skills, ['datum-buttons', 'datum-review', 'datum-setup']);
});

test('a release writes the version into package-lock.json, and a lockfile behind package.json is an error', () => {
  const dir = fixture();
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'x', version: '0.0.0' }));
  writeFileSync(join(dir, 'package-lock.json'), JSON.stringify({ name: 'x', lockfileVersion: 3, packages: { '': { name: 'x', dependencies: {} }, 'node_modules/y': { version: '9.9.9' } } }));
  assert.ok(releaseIssues(dir).some((i) => i.file === 'package-lock.json'), 'a lockfile with no version');
  writeLockVersion(dir, '0.0.0');
  const lock = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8'));
  assert.deepEqual(Object.keys(lock).slice(0, 2), ['name', 'version'], 'in the order npm writes');
  assert.equal(lock.packages[''].version, '0.0.0');
  assert.equal(lock.packages['node_modules/y'].version, '9.9.9', 'dependencies untouched');
  assert.deepEqual(releaseIssues(dir), []);
});
