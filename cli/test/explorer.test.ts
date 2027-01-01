import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { buildTokens } from '../src/stages/build-tokens.ts';
import type { ExplorerData } from '../src/lib/tokens/explorer.ts';
import { apcaContrast } from '../src/lib/tokens/contrast.ts';
import { fixture, REPO } from './helpers.ts';

// The shared fixture token set. After an intended change to the explorer data, run UPDATE_SNAPSHOTS=1
// npm test and review the diff.
const FIXTURE = join(REPO, 'cli/test/fixtures/outputs');
const SNAPSHOT = join(FIXTURE, 'expected.explorer.json');
const EXPLORER = 'packages/tokens/explorer.json';

async function build(dir: string) {
  const result = await validateTokens(dir);
  assert.deepEqual(result.issues.filter((i) => i.severity === 'error'), []);
  return buildTokens(dir, result);
}
const dataOf = async (dir: string) => JSON.parse((await build(dir)).files.get(EXPLORER)!) as ExplorerData;

test('the fixture token set builds to the expected explorer data', async () => {
  const { files } = await build(FIXTURE);
  const json = files.get(EXPLORER)!;
  if (process.env.UPDATE_SNAPSHOTS) writeFileSync(SNAPSHOT, json);
  assert.equal(json, readFileSync(SNAPSHOT, 'utf8').replace(/\r\n/g, '\n'), 'explorer data changed: if intended, run UPDATE_SNAPSHOTS=1 npm test and review the diff');
});

test('each token lists the axes it depends on, its chain, and a value per permutation only when it varies', async () => {
  const d = await dataOf(FIXTURE);
  const by = (p: string) => d.tokens.find((t) => t.path === p)!;
  assert.deepEqual(d.axes.map((a) => [a.name, a.default]), [['brand', 'a'], ['theme', 'light'], ['density', 'comfortable']]);
  assert.equal(d.permutations.length, 8);

  assert.deepEqual(by('palette.blue').dependsOn, []);
  assert.equal(by('palette.blue').values.length, 1);
  assert.deepEqual(by('accent.soft').dependsOn, ['brand']);
  assert.deepEqual(by('color.surface').dependsOn, ['theme']);
  // The same brand slot in light and dark, so the theme does not matter.
  assert.deepEqual(by('color.action').dependsOn, ['brand']);
  assert.deepEqual(by('control.height').dependsOn, ['density']);
  // Depends on density only through icon.md -> text.md.leading: the chain shows the route.
  assert.deepEqual(by('icon.md').dependsOn, ['density']);
  assert.deepEqual(by('icon.md').values[0]!.chain, ['text.md.leading', 'dimension.24']);
  assert.equal(by('icon.md').values.length, 8);

  const action = by('color.action');
  const at = (inputs: Record<string, string>) => d.permutations.findIndex((p) => Object.entries(inputs).every(([k, c]) => p.inputs[k] === c));
  assert.deepEqual(action.values[at({ brand: 'a', theme: 'light' })]!.chain, ['brand.accent', 'palette.blue']);
  assert.deepEqual(action.values[at({ brand: 'b', theme: 'light' })]!.chain, ['brand.accent', 'palette.violet']);
  assert.match(by('palette.white').values[0]!.hex!, /^#fff(fff)?$/);
  assert.equal(by('typography.fixed').values[0]!.value, '600 24px/1.25 Georgia, serif; letter-spacing -0.25px');
});

test('tiers follow the resolver layer and the shared-tier marker', async () => {
  const d = await dataOf(REPO);
  const tierOf = (p: string) => d.tokens.find((t) => t.path === p)?.tier;
  assert.equal(tierOf('palette.blue.600'), 'primitive');
  assert.equal(tierOf('brand.accent.600'), 'brand');
  assert.equal(tierOf('color.action.primary.background'), 'semantic');
  assert.equal(tierOf('control.md.height'), 'shared');
  assert.ok(d.tokens.every((t) => !t.provisional), 'Button and Text field share control');
  const sample = await dataOf(fixture());
  assert.ok(sample.tokens.every((t) => !!t.provisional === (t.tier === 'shared')), 'the marker reaches every token of a provisional group');
});

test('declared contrast carries the WCAG ratio and APCA Lc in every permutation', async () => {
  const d = await dataOf(FIXTURE);
  const text = d.tokens.find((t) => t.path === 'color.text')!;
  assert.equal(text.contrast?.length, 1);
  const [c] = text.contrast!;
  assert.equal(c!.against, 'color.surface');
  assert.equal(c!.ratio.length, 8);
  assert.ok(c!.ratio.every((r) => r >= 4.5 && r <= 21));
  // APCA is signed: dark text on a light surface is positive, light on dark is negative.
  const light = d.permutations.findIndex((p) => p.inputs.theme === 'light');
  const dark = d.permutations.findIndex((p) => p.inputs.theme === 'dark');
  assert.ok(c!.apca[light]! > 90 && c!.apca[dark]! < -90, JSON.stringify(c!.apca));
  assert.ok(apcaContrast('#000', '#fff') > 100);
});
