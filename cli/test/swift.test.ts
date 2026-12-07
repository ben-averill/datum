import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { buildTokens } from '../src/stages/build-tokens.ts';
import { swiftName } from '../src/lib/tokens/swift.ts';
import { REPO } from './helpers.ts';

// The shared fixture token set. After an intended change to the Swift output, run UPDATE_SNAPSHOTS=1
// npm test and review the diff. CI also runs swiftc -typecheck on the snapshot and the real output.
const FIXTURE = join(REPO, 'cli/test/fixtures/outputs');
const SNAPSHOT = join(FIXTURE, 'expected.swift');
const SWIFT = 'packages/tokens/swift/DatumTokens.swift';

async function build(dir: string) {
  const result = await validateTokens(dir);
  assert.deepEqual(result.issues.filter((i) => i.severity === 'error'), []);
  return { result, out: buildTokens(dir, result) };
}
const swiftOf = async (dir: string) => (await build(dir)).out.files.get(SWIFT)!;

/** The argument lines of one permutation's DatumTokens(...) block, by property name. */
function block(swift: string, name: string): Map<string, string> {
  const at = swift.indexOf(`    static let ${name} = DatumTokens(\n`);
  assert.ok(at >= 0, `missing permutation ${name}`);
  const body = swift.slice(at, swift.indexOf('\n    )', at)).split('\n').slice(1);
  return new Map(body.map((l) => /^ {8}(\w+): (.*?),?$/.exec(l)!).map((m) => [m[1]!, m[2]!]));
}

test('the fixture token set builds to the expected Swift', async () => {
  const { out } = await build(FIXTURE);
  assert.deepEqual(out.issues, []);
  const swift = out.files.get(SWIFT)!;
  if (process.env.UPDATE_SNAPSHOTS) writeFileSync(SNAPSHOT, swift);
  assert.equal(swift, readFileSync(SNAPSHOT, 'utf8').replace(/\r\n/g, '\n'), 'Swift changed: if intended, run UPDATE_SNAPSHOTS=1 npm test and review the diff');
});

test('every permutation sets every property, and resolve() reaches each one with the resolver defaults', async () => {
  for (const root of [FIXTURE, REPO]) {
    const { result, out } = await build(root);
    const swift = out.files.get(SWIFT)!;
    const struct = swift.slice(swift.indexOf('public struct DatumTokens'));
    const props = [...struct.matchAll(/^ {4}public let (\w+): /gm)].map((m) => m[1]!);
    assert.equal(new Set(props).size, props.length, 'property names are unique');
    assert.equal(props.length, result.permutations[0]!.tokens.length, 'one property per token');
    for (const p of result.permutations) {
      const name = swiftName(p.key);
      assert.deepEqual([...block(swift, name).keys()], props, `${p.key} sets every property in order`);
      const choice = Object.values(p.inputs).map((c) => `.${c}`).join(', ');
      assert.ok(swift.includes(`        case (${choice}): return ${name}\n`), `resolve reaches ${p.key}`);
    }
    assert.match(swift, /resolve\(brand: DatumBrand = \.a, theme: DatumTheme = \.light, density: DatumDensity = \.comfortable\)/);
  }
});

test('values are resolved: points, sRGB colors through aliases, and typography with a ratio line height', async () => {
  const swift = await swiftOf(FIXTURE);
  const light = block(swift, 'brandAThemeLightDensityComfortable');
  const dark = block(swift, 'brandAThemeDarkDensityCompact');
  assert.equal(light.get('dimension1'), '1');
  assert.equal(light.get('controlHeight'), '40');
  assert.equal(dark.get('controlHeight'), '35');
  assert.equal(light.get('colorSurface'), light.get('paletteWhite'));
  assert.equal(dark.get('colorSurface'), dark.get('paletteInk'));
  assert.match(light.get('paletteWhite')!, /^DatumColor\(red: 1, green: 1, blue: 1, alpha: 1\)$/);
  assert.equal(light.get('typographyFixed'), 'DatumTypography(fontFamily: ["Georgia", "serif"], fontSize: 24, fontWeight: 600, letterSpacing: -0.25, lineHeight: 1.25)');
  assert.match(light.get('typographyBody')!, /fontSize: 16, .* lineHeight: 1\.5\)$/);
  assert.match(dark.get('typographyBody')!, /lineHeight: 1\.4286\)$/);
});

test('names are lower camel case, and two paths with one Swift name fail the build', async () => {
  assert.equal(swiftName('color.action.primary.background'), 'colorActionPrimaryBackground');
  assert.equal(swiftName('font.line-height.300'), 'fontLineHeight300');
  assert.equal(swiftName('brand-a.theme-dark.density-compact'), 'brandAThemeDarkDensityCompact');

  const dir = mkdtempSync(join(tmpdir(), 'datum-swift-'));
  cpSync(join(FIXTURE, 'tokens'), join(dir, 'tokens'), { recursive: true });
  const path = join(dir, 'tokens/semantic.json');
  const doc = JSON.parse(readFileSync(path, 'utf8'));
  doc.dimension1 = { $type: 'dimension', $value: { value: 1, unit: 'px' } };
  writeFileSync(path, JSON.stringify(doc));
  const [issue] = (await build(dir)).out.issues;
  assert.equal(issue?.field, 'dimension1');
  assert.match(issue?.fix ?? '', /rename dimension1 or dimension\.1: both become the Swift name dimension1/);
});
