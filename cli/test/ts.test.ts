import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { buildTokens, writeOutputs } from '../src/stages/build-tokens.ts';
import { REPO } from './helpers.ts';

// The same fixture token set as css.test.ts. After an intended change to the TypeScript output, run
// UPDATE_SNAPSHOTS=1 npm test and review the diff.
const FIXTURE = join(REPO, 'cli/test/fixtures/outputs');
const SNAPSHOT = join(FIXTURE, 'expected.ts');
const TS = 'packages/tokens/ts/tokens.ts';
const CSS = 'packages/tokens/css/datum.css';

async function build(dir: string) {
  const result = await validateTokens(dir);
  assert.deepEqual(result.issues.filter((i) => i.severity === 'error'), []);
  return buildTokens(dir, result);
}

test('the fixture token set builds to the expected TypeScript', async () => {
  const { files, issues } = await build(FIXTURE);
  assert.deepEqual(issues, []);
  const ts = files.get(TS)!;
  if (process.env.UPDATE_SNAPSHOTS) writeFileSync(SNAPSHOT, ts);
  assert.equal(ts, readFileSync(SNAPSHOT, 'utf8').replace(/\r\n/g, '\n'), 'TypeScript changed: if intended, run UPDATE_SNAPSHOTS=1 npm test and review the diff');
});

test('the generated module resolves tokens per permutation, in the CSS units', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'datum-ts-'));
  cpSync(join(FIXTURE, 'tokens'), join(dir, 'tokens'), { recursive: true });
  writeOutputs(dir, (await build(dir)).files);
  const m = await import(pathToFileURL(join(dir, TS)).href);

  assert.equal(Object.keys(m.tokens).length, 8);
  assert.equal(m.permutationKey(), 'brand-a.theme-light.density-comfortable');
  assert.equal(m.permutationKey({ brand: 'b', density: 'compact' }), 'brand-b.theme-light.density-compact');
  // Unmarked dimensions are rem; a px-marked one stays px, also through a reference.
  assert.equal(m.tokenValue('control.radius', { brand: 'b' }), '0.5rem');
  assert.equal(m.tokenValue('border.width'), '1px');
  assert.equal(m.tokenValue('color.action', { brand: 'b' }), 'oklch(0.5000 0.2000 298.00)');
  assert.deepEqual(m.tokenValue('typography.body', { brand: 'b', density: 'compact' }), {
    fontFamily: '"Times New Roman"', fontSize: '0.875rem', fontWeight: 400, letterSpacing: '0rem', lineHeight: 1.4286,
  });
  assert.deepEqual(m.cssVar['typography.body'], { font: 'var(--typography-body)', letterSpacing: 'var(--typography-body-letter-spacing)' });
  assert.equal(m.cssVar['icon.md'], 'var(--icon-md)');
});

test('every custom property the TypeScript names is declared in the CSS', async () => {
  for (const root of [FIXTURE, REPO]) {
    const { files } = await build(root);
    const declared = new Set([...files.get(CSS)!.matchAll(/^\s+(--[\w-]+):/gm)].map((x) => x[1]));
    const named = [...files.get(TS)!.matchAll(/var\((--[\w-]+)\)/g)].map((x) => x[1]!);
    assert.ok(named.length > 0);
    assert.deepEqual(named.filter((n) => !declared.has(n)), [], root);
  }
});
