import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { buildTokens } from '../src/stages/build-tokens.ts';
import { figmaColor, figmaFamily } from '../src/lib/tokens/figma.ts';
import type { FigmaPayload, FigmaValue } from '../src/lib/tokens/figma.ts';
import { REPO } from './helpers.ts';

// The shared fixture token set. After an intended change to the payload, run UPDATE_SNAPSHOTS=1 npm test
// and review the diff.
const FIXTURE = join(REPO, 'cli/test/fixtures/outputs');
const SNAPSHOT = join(FIXTURE, 'expected.figma.json');
const FIGMA = 'packages/tokens/figma/variables.json';

async function build(dir: string) {
  const result = await validateTokens(dir);
  assert.deepEqual(result.issues.filter((i) => i.severity === 'error'), []);
  return buildTokens(dir, result);
}
const payloadOf = async (dir: string) => JSON.parse((await build(dir)).files.get(FIGMA)!) as FigmaPayload;
function copyFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'datum-figma-'));
  cpSync(join(FIXTURE, 'tokens'), join(dir, 'tokens'), { recursive: true });
  return dir;
}

test('the fixture token set builds to the expected Figma payload', async () => {
  const { files, issues } = await build(FIXTURE);
  assert.deepEqual(issues, []);
  const json = files.get(FIGMA)!;
  if (process.env.UPDATE_SNAPSHOTS) writeFileSync(SNAPSHOT, json);
  assert.equal(json, readFileSync(SNAPSHOT, 'utf8').replace(/\r\n/g, '\n'), 'Figma payload changed: if intended, run UPDATE_SNAPSHOTS=1 npm test and review the diff');
});

test('the payload Figma would load is complete: every mode has a value and every alias resolves to the same type', async () => {
  for (const root of [FIXTURE, REPO]) {
    const p = await payloadOf(root);
    const types = new Map(p.collections.flatMap((c) => c.variables.map((v) => [v.name, v.type])));
    assert.equal(types.size, p.collections.reduce((n, c) => n + c.variables.length, 0), 'variable names are unique');
    for (const c of p.collections) {
      assert.ok(c.modes.includes(c.defaultMode), c.name);
      for (const v of c.variables) {
        assert.deepEqual(Object.keys(v.valuesByMode), c.modes, v.name);
        for (const val of Object.values(v.valuesByMode)) {
          if (typeof val === 'object' && 'alias' in val) assert.equal(types.get(val.alias), v.type, `${v.name} aliases ${val.alias}`);
        }
      }
    }
    const expect: Record<string, string> = { fontFamily: 'STRING', fontSize: 'FLOAT', fontWeight: 'FLOAT', letterSpacing: 'FLOAT', lineHeight: 'FLOAT' };
    for (const s of p.textStyles) {
      for (const [k, type] of Object.entries(expect)) {
        const val = s[k as keyof typeof s] as FigmaValue;
        if (typeof val === 'object' && 'alias' in val) assert.equal(types.get(val.alias), type, `${s.name}.${k} aliases ${val.alias}`);
      }
    }
  }
});

test('collections follow the resolver: a mode per context, primitives and brand slots hidden', async () => {
  const p = await payloadOf(REPO);
  assert.deepEqual(p.collections.map((c) => [c.name, c.modes.join('/'), c.defaultMode, c.hiddenFromPublishing]), [
    ['Primitives', 'default', 'default', true],
    ['Semantic', 'default', 'default', false],
    ['Brand', 'a/b', 'a', true],
    ['Theme', 'light/dark', 'light', false],
    ['Density', 'comfortable/compact', 'comfortable', false],
  ]);
  const v = (name: string) => p.collections.flatMap((c) => c.variables).find((x) => x.name === name);
  assert.deepEqual(v('color/action/primary/background')?.valuesByMode, { light: { alias: 'brand/accent/600' }, dark: { alias: 'brand/accent/300' } });
  assert.deepEqual(v('dimension/radius/md')?.valuesByMode, { default: 6 });
  const heading = p.textStyles.find((s) => s.name === 'typography/heading/md');
  assert.deepEqual(heading?.lineHeight, { alias: 'font/leading/600' });
  assert.deepEqual(heading?.fontFamily, { alias: 'brand/font/family/heading' });
});

test('colors become sRGB channels and font stacks become one family', () => {
  assert.deepEqual(figmaColor({ colorSpace: 'oklch', components: [1, 0, 0] }), { r: 1, g: 1, b: 1, a: 1 });
  const wide = figmaColor({ colorSpace: 'oklch', components: [0.7, 0.4, 145], alpha: 0.5 });
  assert.ok([wide.r, wide.g, wide.b].every((c) => c >= 0 && c <= 1), 'mapped into sRGB');
  assert.equal(wide.a, 0.5);
  assert.equal(figmaFamily(['system-ui', '-apple-system', 'Segoe UI', 'sans-serif']), 'Segoe UI');
  assert.throws(() => figmaFamily(['system-ui', 'sans-serif']), /names no family Figma can use/);
});

test('a text style needs a px line height: a ratio without a leading twin fails, a literal ratio with a literal size converts', async () => {
  const dir = copyFixture();
  const fixed = (await payloadOf(dir)).textStyles.find((s) => s.name === 'typography/fixed');
  assert.equal(fixed?.lineHeight, 30, '24px x 1.25');

  const path = join(dir, 'tokens/semantic.json');
  const doc = JSON.parse(readFileSync(path, 'utf8'));
  doc.typography.body.$value.lineHeight = '{font.line-height.normal}';
  writeFileSync(path, JSON.stringify(doc));
  const result = await validateTokens(dir);
  const [issue] = buildTokens(dir, result).issues;
  assert.equal(issue?.field, 'typography.body');
  assert.match(issue?.fix ?? '', /\{font\.line-height\.normal\} is a ratio with no px twin; add font\.leading\.normal as a dimension/);
});
