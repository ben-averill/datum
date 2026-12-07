import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { buildTokens, checkOutputs, writeOutputs } from '../src/stages/build-tokens.ts';
import { dimension, fontFamily } from '../src/lib/tokens/css.ts';
import { REPO } from './helpers.ts';

// A small token set that exercises every placement rule of the CSS build. Its expected output is a
// snapshot: after an intended change, run UPDATE_SNAPSHOTS=1 npm test and review the diff.
const FIXTURE = join(REPO, 'cli/test/fixtures/css');
const SNAPSHOT = join(FIXTURE, 'expected.css');
const CSS = 'packages/tokens/css/datum.css';

function copyFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'datum-css-'));
  cpSync(join(FIXTURE, 'tokens'), join(dir, 'tokens'), { recursive: true });
  return dir;
}
async function build(dir: string) {
  const result = await validateTokens(dir);
  assert.deepEqual(result.issues.filter((i) => i.severity === 'error'), []);
  return buildTokens(dir, result);
}

test('the fixture token set builds to the expected CSS', async () => {
  const { files, issues } = await build(FIXTURE);
  assert.deepEqual(issues, []);
  const css = files.get(CSS)!;
  if (process.env.UPDATE_SNAPSHOTS) writeFileSync(SNAPSHOT, css);
  assert.equal(css, readFileSync(SNAPSHOT, 'utf8').replace(/\r\n/g, '\n'), 'CSS changed: if intended, run UPDATE_SNAPSHOTS=1 npm test and review the diff');
});

test('each token lands where nested axis switching still reaches it', async () => {
  const css = (await build(FIXTURE)).files.get(CSS)!;
  const blockOf = (decl: string) => {
    const at = css.indexOf(`    ${decl}`);
    assert.ok(at >= 0, `missing: ${decl}`);
    return /\/\* ([^*]+) \*\/\n {2}([^{]+) \{\n[^}]*$/.exec(css.slice(0, at))![2]!.trim();
  };
  const ANY = ':root, [data-brand], [data-theme], [data-density]';
  // A set token with no axis dependency stays on :root, in rem.
  assert.equal(blockOf('--border-width: var(--dimension-stroke-1);'), ':root');
  assert.equal(blockOf('--dimension-1: 0.0625rem;'), ':root');
  // Set tokens that depend on an axis, directly or through another token, are re-declared.
  assert.equal(blockOf('--accent-soft: var(--brand-accent);'), ANY);
  assert.equal(blockOf('--icon-md: var(--text-md-leading);'), ANY);
  // Theme colors fold into light-dark(); those that reach the brand are re-declared.
  assert.equal(blockOf('--color-surface: light-dark(var(--palette-white), var(--palette-ink));'), ':root');
  assert.equal(blockOf('--color-fixed: var(--palette-blue);'), ':root');
  assert.equal(blockOf('--color-action: var(--brand-accent);'), ANY);
  // Values that differ per context go in that context's block; the default also on :root.
  assert.equal(blockOf('--shadow-offset: var(--dimension-8);'), '[data-theme="dark"]');
  assert.equal(blockOf('--control-height: 2.5rem;'), ':root, [data-density="comfortable"]');
  assert.equal(blockOf('--control-height: 2.1875rem;'), '[data-density="compact"]');
  assert.equal(blockOf('--control-radius: var(--brand-radius);'), ANY);
  assert.match(css, /\[data-theme="dark"\] \{\n {4}color-scheme: dark;/);
});

test('a typography token becomes a font shorthand and a letter-spacing property', async () => {
  const css = (await build(FIXTURE)).files.get(CSS)!;
  assert.match(css, /--typography-body: var\(--font-weight-regular\) var\(--text-md-size\)\/var\(--font-line-height-normal\) var\(--brand-family\);/);
  assert.match(css, /--typography-body-letter-spacing: 0rem;/);
  assert.match(css, /--typography-fixed: 600 1\.5rem\/1\.25 Georgia, serif;/);
  assert.match(css, /--typography-fixed-letter-spacing: var\(--font-tracking-tight\);/);
});

test('literal values: px becomes rem, and font names with spaces are quoted', () => {
  assert.equal(dimension('16px'), '1rem');
  assert.equal(dimension({ value: -0.25, unit: 'px' }), '-0.015625rem');
  assert.equal(dimension({ value: 1.5, unit: 'rem' }), '1.5rem');
  assert.equal(fontFamily(['system-ui', 'Segoe UI', '-apple-system', 'sans-serif']), 'system-ui, "Segoe UI", -apple-system, sans-serif');
});

test('a token that differs per context and depends on another axis through a set token fails the build', async () => {
  const dir = copyFixture();
  const path = join(dir, 'tokens/density/compact.json');
  const doc = JSON.parse(readFileSync(path, 'utf8'));
  doc.control.height = { $type: 'dimension', $value: '{icon.md}' };
  const comfortable = JSON.parse(readFileSync(join(dir, 'tokens/density/comfortable.json'), 'utf8'));
  comfortable.control.height = { $type: 'dimension', $value: '{border.width}' };
  writeFileSync(join(dir, 'tokens/density/comfortable.json'), JSON.stringify(comfortable));
  // icon.md depends on density only, so this is fine.
  writeFileSync(path, JSON.stringify(doc));
  assert.deepEqual((await build(dir)).issues, []);
  // accent.soft depends on brand: nested brand switching would not reach control.height.
  doc.control.height = { $type: 'color', $value: '{accent.soft}' };
  comfortable.control.height = { $type: 'color', $value: '{palette.white}' };
  writeFileSync(path, JSON.stringify(doc));
  writeFileSync(join(dir, 'tokens/density/comfortable.json'), JSON.stringify(comfortable));
  const [issue] = (await build(dir)).issues;
  assert.equal(issue?.file, 'tokens/density/comfortable.json');
  assert.equal(issue?.field, 'control.height');
  assert.match(issue?.expected ?? '', /does not depend on the brand axis, because control\.height differs per density context/);
});

test('ds build writes the package, and check mode reports drift and stray files', async () => {
  const dir = copyFixture();
  const { files } = await build(dir);
  assert.deepEqual(checkOutputs(dir, files).map((i) => i.expected), ['packages/tokens/GENERATED.md to exist', `${CSS} to exist`]);
  writeFileSync(join(dir, 'stray.txt'), '');
  writeOutputs(dir, files);
  assert.deepEqual(checkOutputs(dir, files), []);

  writeFileSync(join(dir, CSS), readFileSync(join(dir, CSS), 'utf8').replace('1rem', '2rem'));
  writeFileSync(join(dir, 'packages/tokens/old.css'), '');
  const drift = checkOutputs(dir, files);
  assert.deepEqual(drift.map((i) => [i.file, i.expected]), [[CSS, `${CSS} to match the token source`], ['packages/tokens/old.css', 'only files ds build generates']]);
  writeOutputs(dir, files);
  assert.equal(existsSync(join(dir, 'packages/tokens/old.css')), false);
  assert.equal(existsSync(join(dir, 'stray.txt')), true, 'only packages/tokens/ is owned by the build');
});

test('tokens marked px stay px, and a px token must not reference a rem one', async () => {
  const css = (await build(FIXTURE)).files.get(CSS)!;
  assert.match(css, /--dimension-stroke-1: 1px;/);
  assert.match(css, /--border-width: var\(--dimension-stroke-1\);/);
  assert.match(css, /--dimension-1: 0\.0625rem;/);

  const dir = copyFixture();
  const semantic = join(dir, 'tokens/semantic.json');
  const doc = JSON.parse(readFileSync(semantic, 'utf8'));
  doc.border.width.$value = '{dimension.1}';
  doc.accent.$extensions = { 'org.datum.css': { unit: 'em' } };
  writeFileSync(semantic, JSON.stringify(doc));
  const issues = (await validateTokens(dir)).issues.filter((i) => i.severity === 'error');
  const by = (field: string) => issues.find((i) => i.field === field);
  assert.match(by('border.width')?.expected ?? '', /a reference to a px dimension, because org\.datum\.css marks border\.width px, but \{dimension\.1\} is written in rem/);
  assert.match(by('accent.soft.$extensions.org.datum.css')?.expected ?? '', /\{ "unit": "px" \} or \{ "unit": "rem" \}/);

  doc.accent.$extensions = { 'org.datum.css': { unit: 'px' } };
  doc.border.width.$value = '{dimension.stroke.1}';
  writeFileSync(semantic, JSON.stringify(doc));
  const [color] = (await validateTokens(dir)).issues.filter((i) => i.severity === 'error');
  assert.equal(color?.field, 'accent.soft');
  assert.match(color?.expected ?? '', /a dimension token, because org\.datum\.css sets a CSS unit, but it is color/);
});
