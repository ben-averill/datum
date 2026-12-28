// Deprecation (ADR 042): the markers' checks, the warnings at each use, what each output says, the removal rule,
// the release each deprecation shipped in, the changelog headings, and the migration guide.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { REPO, edit } from './helpers.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { tokensFor, validateSpecs } from '../src/stages/validate-specs.ts';
import { deprecatedGlyphsOf, glyphsOf, validateIcons } from '../src/stages/validate-icons.ts';
import { validateSkills } from '../src/stages/validate-skills.ts';
import type { Api } from '../src/lib/release.ts';
import { changelogSection, compareApis, deprecationReleases, removalIssues } from '../src/lib/release.ts';
import type { Spec } from '../src/lib/specs.ts';
import type { ExplorerData } from '../src/lib/tokens/explorer-types.ts';
import { migrationMarkdown } from '../../generators/docs/migration.ts';
import { deprecationWarnings, propMembers } from '../../generators/react/props.ts';

/** The sample project, which deprecates a token, a component, a prop, a value, and a glyph. */
function sample(): string {
  const dir = mkdtempSync(join(tmpdir(), 'datum-deprecation-'));
  cpSync(join(REPO, 'cli/test/fixtures/project'), dir, { recursive: true });
  cpSync(join(REPO, 'schema'), join(dir, 'schema'), { recursive: true });
  mkdirSync(join(dir, 'docs/decisions'), { recursive: true });
  return dir;
}

async function check(dir: string) {
  const tokens = await validateTokens(dir);
  const specTokens = tokensFor(dir, tokens);
  const icons = validateIcons(dir);
  const specs = validateSpecs(dir, specTokens, glyphsOf(icons));
  const skills = validateSkills(dir, specs.specs.map((s) => s.data), specTokens, glyphsOf(icons), deprecatedGlyphsOf(icons));
  return { tokens: tokens.issues, icons: icons.issues, specs: specs.issues, skills: skills.issues };
}
const errors = (issues: Array<{ severity: string; field: string }>) => issues.filter((i) => i.severity === 'error').map((i) => i.field);
const BASE = 'tokens/semantic/base.json';

test('the sample deprecations are valid', async () => {
  const r = await check(sample());
  assert.deepEqual([...errors(r.tokens), ...errors(r.icons), ...errors(r.specs), ...errors(r.skills)], []);
});

test('a token marker is a reason on a token, with a replacement only beside it', async () => {
  let dir = sample();
  edit(dir, BASE, '"$deprecated": "Renamed to radius.full, the name the other radius steps follow."', '"$deprecated": true');
  assert.ok(errors((await check(dir)).tokens).some((f) => f.includes('radius.round')), 'a boolean $deprecated fails');

  dir = sample();
  edit(dir, BASE, '"$deprecated": "Renamed to radius.full, the name the other radius steps follow.",\n', '');
  assert.ok(errors((await check(dir)).tokens).some((f) => f.includes('radius.round')), 'replaced-by without $deprecated fails');

  dir = sample();
  edit(dir, BASE, '"org.datum.replaced-by": "radius.full"', '"org.datum.replaced-by": "radius.none-such"');
  assert.ok(errors((await check(dir)).tokens).some((f) => f.includes('radius.round')), 'a missing replacement fails');
});

test('a spec marker names a live replacement, on an optional prop and a value other than the default', async () => {
  let dir = sample();
  edit(dir, 'specs/button/button.spec.yaml', 'replacement: icon-leading', 'replacement: icon-middle');
  assert.deepEqual(errors((await check(dir)).specs), ['props.icon-trailing.deprecated.replacement']);

  dir = sample();
  edit(dir, 'specs/icon/icon.spec.yaml', /deprecated-values:\n {6}muted:/, 'deprecated-values:\n      loud:');
  assert.deepEqual(errors((await check(dir)).specs), ['props.tone.deprecated-values.loud']);
});

test('a glyph marker names a live glyph', async () => {
  const dir = sample();
  edit(dir, 'icons/icons.yaml', 'replacement: check', 'replacement: settings');
  assert.deepEqual(errors((await check(dir)).icons), ['icons.settings.deprecated.replacement']);
});

test('a spec that uses something deprecated warns, naming the replacement', async () => {
  const dir = sample();
  edit(dir, 'specs/button/button.spec.yaml', 'name: "{icon-leading}"\n      size: "{size}"', 'name: "{icon-leading}"\n      size: "{size}"\n      tone: muted');
  edit(dir, 'specs/card/card.spec.yaml', 'radius: radius.lg', 'radius: radius.round');
  const warnings = (await check(dir)).specs.filter((i) => i.severity === 'warning');
  assert.deepEqual(warnings.map((w) => [w.file, w.field, w.fix]).filter(([, field]) => !String(field).startsWith('control')), [
    ['specs/button/button.spec.yaml', 'anatomy.icon-leading.props.tone', 'use tone="default" instead'],
    ['specs/card/card.spec.yaml', 'tokens.base.container.radius', 'use radius.full instead'],
  ]);
});

test('a skill that names something deprecated fails', async () => {
  const dir = sample();
  const skill = readdirSkill(dir);
  writeFileSync(skill, `${readFileSync(skill, 'utf8')}\nAlso: \`<Button label="Go" iconTrailing="plus" />\`, \`<Icon name="settings" tone="muted" />\`, \`radius.round\`, and \`var(--radius-round)\`.\n`);
  const fields = errors((await check(dir)).skills);
  for (const f of ['Button.iconTrailing', 'Icon.name', 'Icon.tone', 'radius.round', '--radius-round']) assert.ok(fields.includes(f), `${f} in ${fields.join(', ')}`);
});

function readdirSkill(dir: string): string {
  const name = readdirSync(join(dir, 'skills'))[0]!;
  return join(dir, 'skills', name, 'SKILL.md');
}

const api = (): Api => ({
  version: '0.1.0',
  date: '2026-12-28',
  components: {
    button: { status: 'stable', props: { size: { type: "'sm' | 'md' | 'xl'", default: 'md', required: false }, icon: { type: 'IconName', required: false } }, events: [], states: [] },
    tag: { status: 'draft', props: { tone: { type: "'a' | 'b'", required: false } }, events: [], states: [] },
  },
  tokens: { 'radius.round': { type: 'dimension', value: '999px' }, 'radius.full': { type: 'dimension', value: '999px' } },
  icons: { settings: { mirror: false }, check: { mirror: false } },
  skills: [],
});
const edited = (f: (a: Api) => void, from = api()) => { const a = structuredClone(from); f(a); return a; };
const lines = (a: Api, b: Api) => compareApis(a, b).map((c) => `${c.level} ${c.kind}: ${c.text}`);

test('deprecating is a minor change, and so is taking it back', () => {
  const after = edited((a) => { a.tokens['radius.round']!.deprecated = { reason: 'Renamed.', replacement: 'radius.full' }; });
  assert.deepEqual(lines(api(), after), ['minor deprecated: Token `radius.round` deprecated, use `radius.full` instead: Renamed.']);
  assert.deepEqual(lines(after, api()), ['minor changed: Token `radius.round` is no longer deprecated.']);
});

test('removing is major, and a draft component\'s breaking changes are minor', () => {
  assert.deepEqual(lines(api(), edited((a) => { delete a.components.button!.props.icon; })).map((l) => l.split(':')[0]), ['major removed']);
  assert.deepEqual(lines(api(), edited((a) => { delete a.components.tag; })).map((l) => l.split(':')[0]), ['minor removed']);
});

test('only what the last release shipped as deprecated may be removed', () => {
  const removed = edited((a) => { delete a.tokens['radius.round']; delete a.components.button!.props.icon; a.components.button!.props.size!.type = "'sm' | 'md'"; delete a.icons.settings; delete a.components.tag; });
  assert.deepEqual(removalIssues(api(), removed).map((i) => i.field).sort(), ['icons.settings', 'props.icon', 'props.size.values', 'radius.round']);

  const shipped = edited((a) => {
    a.tokens['radius.round']!.deprecated = { reason: 'Renamed.' };
    a.components.button!.props.icon!.deprecated = { reason: 'Gone.' };
    a.components.button!.props.size!.deprecatedValues = { xl: { reason: 'Too big.' } };
    a.icons.settings!.deprecated = { reason: 'Gone.' };
  });
  assert.deepEqual(removalIssues(shipped, removed), []);
});

test('a snapshot without a status falls back to the current one', () => {
  const before = edited((a) => { delete a.components.tag!.status; });
  const after = edited((a) => { delete a.components.tag; });
  assert.equal(removalIssues(before, after, { tag: 'draft' }).length, 0);
  assert.equal(removalIssues(before, after, { tag: 'stable' }).length, 1);
});

test('each deprecation is dated by the first release that shipped it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'datum-releases-'));
  mkdirSync(join(dir, 'releases'));
  writeFileSync(join(dir, 'releases/0.1.0.json'), JSON.stringify(api()));
  writeFileSync(join(dir, 'releases/0.2.0.json'), JSON.stringify(edited((a) => { a.version = '0.2.0'; a.tokens['radius.round']!.deprecated = { reason: 'Renamed.' }; })));
  writeFileSync(join(dir, 'releases/0.3.0.json'), JSON.stringify(edited((a) => { a.version = '0.3.0'; a.tokens['radius.round']!.deprecated = { reason: 'Renamed.' }; a.icons.settings!.deprecated = { reason: 'x' }; })));
  const since = deprecationReleases(dir);
  assert.equal(since('token:radius.round'), '0.2.0');
  assert.equal(since('icon:settings'), '0.3.0');
  assert.equal(since('icon:check'), 'unreleased');
});

test('the changelog files removals and deprecations under their own headings, with the migration link', () => {
  const section = changelogSection({
    version: '0.2.0', date: '2026-12-30', bump: 'minor', pulls: [], repoUrl: 'https://github.com/o/r',
    changes: [{ level: 'minor', kind: 'deprecated', text: 'Token `radius.round` deprecated.' }, { level: 'minor', kind: 'added', text: 'Token `radius.full` added.' }],
  });
  assert.match(section, /### Deprecated\n\n- Token `radius.round` deprecated\.\n\nHow to migrate: \[the migration guide\]\(https:\/\/github\.com\/o\/r\/blob\/v0\.2\.0\/packages\/docs\/migration\.md#v0\.2\.0\)/);
  assert.ok(section.indexOf('### Deprecated') < section.indexOf('### Added'));
});

const spec = (s: Partial<Spec>): Spec => ({ name: 'button', title: 'Button', description: 'x', status: 'stable', category: 'actions', anatomy: {}, behavior: {}, ...s } as unknown as Spec);
const explorer = (tokens: Array<Partial<ExplorerData['tokens'][number]>>): ExplorerData => ({ tokens } as unknown as ExplorerData);

test('the migration guide files each item under its release, with a before and after', () => {
  const md = migrationMarkdown({
    specs: [spec({ props: { size: { type: 'enum', values: ['sm', 'md', 'xl'], 'deprecated-values': { xl: { reason: 'Too big.', replacement: 'md' } }, description: 'x' } } as Spec['props'] })],
    explorer: explorer([{ path: 'radius.round', tier: 'semantic', deprecated: { reason: 'Renamed.', replacement: 'radius.full' } }, { path: 'radius.full', tier: 'semantic' }]),
    icons: [{ name: 'check' }],
    releases: [{ version: '0.1.0', api: edited((a) => { a.icons.settings!.deprecated = { reason: 'Unused.' }; }) }],
    since: (key) => (key === 'token:radius.round' || key === 'icon:settings' ? '0.1.0' : 'unreleased'),
  });
  assert.ok(md.indexOf('## Unreleased') < md.indexOf('<a id="v0.1.0"></a>'));
  assert.match(md, /<Button size="xl" \/>\n\n\/\/ After\n<Button size="md" \/>/);
  assert.match(md, /var\(--radius-round\)\n\n\/\* After \*\/\nvar\(--radius-full\)/);
  assert.match(md, /The `settings` icon is removed\. It was deprecated in 0.1.0: Unused\./);
  // Only what was deprecated is listed as removed: the undeprecated Tag could not have been removed.
  assert.doesNotMatch(md, /Tag/);
});

test('with nothing deprecated, the guide says so', () => {
  assert.match(migrationMarkdown({ specs: [], explorer: explorer([]) }), /Nothing has been deprecated or removed yet\./);
});

test('React marks a deprecated prop and warns once in development', () => {
  const s = spec({ props: { 'icon-trailing': { type: 'icon', description: 'After the label.', deprecated: { reason: 'Unused.', replacement: 'icon-leading' } }, 'icon-leading': { type: 'icon', description: 'Before.' } } as Spec['props'] });
  assert.match(propMembers(s)[0]!, /@deprecated Use iconLeading\. Unused\./);
  assert.match(deprecationWarnings(s), /if \(iconTrailing !== undefined\) warnDeprecated\("prop:button\.iconTrailing"/);
});
