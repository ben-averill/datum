import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { fixture } from './helpers.ts';

type Json = Record<string, any>;
const errors = async (dir: string) => (await validateTokens(dir)).issues.filter((i) => i.severity === 'error');
function editJson(dir: string, file: string, change: (d: Json) => void): void {
  const path = join(dir, 'tokens', file);
  const doc = JSON.parse(readFileSync(path, 'utf8')) as Json;
  change(doc);
  writeFileSync(path, JSON.stringify(doc, null, 2));
}
const ref = (r: string) => ({ $value: `{${r}}` });

test('a token missing from one context of a modifier names the file that lacks it', async () => {
  const dir = fixture();
  editJson(dir, 'brand/b.json', (d) => delete d.brand.accent['800']);
  const issues = await errors(dir);
  const issue = issues.find((i) => i.field === 'brand.accent.800');
  assert.equal(issue?.file, 'tokens/brand/b.json');
  assert.match(issue?.expected ?? '', /a value for brand b, because a defines it/);
  assert.match(issue?.fix ?? '', /add brand\.accent\.800 to tokens\/brand\/b\.json/);
});

test('a token must have the same type in every context', async () => {
  const dir = fixture();
  editJson(dir, 'density/compact.json', (d) => { d.control.md.gap.$type = 'number'; });
  const issue = (await errors(dir)).find((i) => i.field === 'control.md.gap');
  assert.equal(issue?.file, 'tokens/density/compact.json');
  assert.match(issue?.expected ?? '', /same \$type in every density context, but it is number here and dimension in comfortable/);
});

test('a value that differs per context and references another axis breaks the cross-axis rule', async () => {
  const dir = fixture();
  editJson(dir, 'density/compact.json', (d) => { d.control.md.radius = ref('dimension.radius.sm'); });
  const issue = (await errors(dir)).find((i) => i.field === 'control.md.radius');
  assert.equal(issue?.file, 'tokens/density/comfortable.json');
  assert.match(issue?.expected ?? '', /does not reference the brand axis, because control\.md\.radius differs per density context/);
  assert.match(issue?.fix ?? '', /move the difference into the brand files/);
});

test('theme colors may differ per theme and reference brand slots, other theme tokens may not', async () => {
  const dir = fixture();
  editJson(dir, 'theme/light.json', (d) => { d.shape = { $type: 'dimension', surface: ref('brand.radius.control') }; });
  editJson(dir, 'theme/dark.json', (d) => { d.shape = { $type: 'dimension', surface: ref('dimension.radius.sm') }; });
  const issues = await errors(dir);
  assert.deepEqual(issues.map((i) => [i.file, i.field]), [['tokens/theme/light.json', 'shape.surface']], JSON.stringify(issues));
});

test('two modifiers may not define the same token', async () => {
  const dir = fixture();
  for (const f of ['theme/light.json', 'theme/dark.json']) editJson(dir, f, (d) => { d.space = { $type: 'dimension', xs: ref('dimension.size.4') }; });
  const issue = (await errors(dir)).find((i) => i.field === 'space.xs');
  assert.match(issue?.expected ?? '', /owned by one axis, but both theme and density define it/);
});

test('names use lowercase segments and keep each tier in its layer', async () => {
  const dir = fixture();
  editJson(dir, 'semantic/base.json', (d) => {
    d.border.width.Heavy = ref('dimension.border.thick');
    d.palette = { $type: 'color', mine: ref('palette.white') };
    d.brand = { $type: 'color', extra: ref('palette.white') };
  });
  const issues = await errors(dir);
  const by = (field: string) => issues.find((i) => i.field === field);
  assert.match(by('border.width.Heavy')?.expected ?? '', /"Heavy" is not/);
  assert.match(by('border.width.Heavy')?.fix ?? '', /"heavy"/);
  assert.match(by('palette.mine')?.expected ?? '', /reserved for the primitive set/);
  assert.match(by('brand.extra')?.expected ?? '', /reserved for the brand axis/);
});

test('a token defined in a set and again in a modifier is a collision, reported instead of crashing', async () => {
  const dir = fixture();
  for (const f of ['density/comfortable.json', 'density/compact.json']) {
    editJson(dir, f, (d) => { d.border = { width: { $type: 'dimension', default: ref('dimension.border.thick') } }; });
  }
  const issues = (await errors(dir)).filter((i) => i.field === 'border.width.default');
  assert.deepEqual(issues.map((i) => i.file).sort(), ['tokens/density/comfortable.json', 'tokens/density/compact.json']);
  assert.match(issues[0]?.expected ?? '', /defined once, but tokens\/semantic\/base\.json also defines it/);
});
