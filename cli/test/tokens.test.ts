import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { loadResolver, permutations, sourcesFor } from '../src/lib/tokens/resolver.ts';
import { REPO, fixture, edit } from './helpers.ts';

const errors = async (dir: string) => (await validateTokens(dir)).issues.filter((i) => i.severity === 'error');

test('the real tokens resolve in every brand, theme, and density', async () => {
  const r = await validateTokens(REPO);
  // The provisional control group warns until two specs use it (M3); a warning does not stop resolving.
  assert.deepEqual(r.issues.map((i) => [i.severity, i.field]), [['warning', 'control.$extensions.org.datum.shared']]);
  assert.equal(r.permutations.length, 8);
  const p = r.permutations.find((x) => x.key === 'brand-b.theme-dark.density-compact');
  const value = (path: string) => p?.tokens.find((t) => t.path === path)?.value;
  assert.match(String(value('color.action.primary.background')), /^oklch\(0\.8000 0\.1[0-9]{3} 298\.00\)$/);
  assert.equal(value('control.md.height'), '32px');
  assert.equal(value('control.md.radius'), '999px');
});

test('later sources win: a modifier context comes after the primitive set', () => {
  const { resolver } = loadResolver(REPO);
  assert.ok(resolver);
  const files = sourcesFor(resolver, { brand: 'b', theme: 'dark', density: 'compact' }).map((f) => f.replaceAll('\\', '/'));
  assert.deepEqual(files.map((f) => f.slice(f.indexOf('tokens/'))), [
    'tokens/primitives/palette.scales.json',
    'tokens/primitives/dimension.json',
    'tokens/primitives/type-scale.json',
    'tokens/primitives/font.json',
    'tokens/semantic/base.json',
    'tokens/brand/b.json',
    'tokens/theme/dark.json',
    'tokens/density/compact.json',
  ]);
  assert.equal(permutations(resolver).length, 8);
});

test('a broken reference names the file, the token, the missing target, and is reported once', async () => {
  const dir = fixture();
  edit(dir, 'tokens/theme/dark.json', '"{brand.accent.300}"', '"{brand.accent.3000}"');
  const issues = await errors(dir);
  assert.equal(issues.length, 1, JSON.stringify(issues));
  const [issue] = issues;
  assert.equal(issue?.file, 'tokens/theme/dark.json');
  assert.equal(issue?.field, 'color.text.link');
  assert.match(issue?.expected ?? '', /\{brand\.accent\.3000\} is not defined/);
  assert.match(issue?.fix ?? '', /fix the reference/);
});

test('resolver problems are reported with the field and a fix', async () => {
  const dir = fixture();
  const path = join(dir, 'tokens/resolver.json');
  const doc = JSON.parse(readFileSync(path, 'utf8'));
  doc.modifiers.density.contexts = { comfortable: doc.modifiers.density.contexts.comfortable };
  doc.modifiers.theme.default = 'dim';
  doc.sets.extra = { sources: [{ $ref: 'primitives/missing.json' }] };
  writeFileSync(path, JSON.stringify(doc));
  const issues = await errors(dir);
  const by = (field: string) => issues.find((i) => i.field === field);
  assert.match(by('modifiers.density.contexts')?.expected ?? '', /at least 2 contexts/);
  assert.match(by('modifiers.theme.default')?.expected ?? '', /one of light, dark/);
  assert.match(by('sets.extra')?.fix ?? '', /resolutionOrder/);
});

test('a missing source file names the path', async () => {
  const dir = fixture();
  rmSync(join(dir, 'tokens/brand/b.json'));
  const [issue] = await errors(dir);
  assert.equal(issue?.field, 'modifiers.brand.contexts.b[0]');
  assert.match(issue?.expected ?? '', /tokens\/brand\/b\.json is missing/);
});

test('a root $description in a token file is an error', async () => {
  const dir = fixture();
  edit(dir, 'tokens/brand/a.json', /^\{/, '{\n  "$description": "Brand A",');
  const [issue] = await errors(dir);
  assert.equal(issue?.file, 'tokens/brand/a.json');
  assert.equal(issue?.field, '$description');
});

test('a repo without tokens has nothing to validate', async () => {
  const dir = fixture();
  rmSync(join(dir, 'tokens'), { recursive: true });
  const r = await validateTokens(dir);
  assert.equal(r.present, false);
  assert.deepEqual(r.issues, []);
});
