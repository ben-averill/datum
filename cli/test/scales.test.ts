import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Color from 'colorjs.io';
import { expandScales, fitChroma, readScales } from '../src/lib/tokens/scales.ts';
import type { ScaleDefinition } from '../src/lib/tokens/scales.ts';
import { contrastRatio } from '../src/lib/tokens/contrast.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { REPO, fixture, edit } from './helpers.ts';

const SCALES = 'tokens/primitives/palette.scales.json';
const errors = async (dir: string) => (await validateTokens(dir)).issues.filter((i) => i.severity === 'error');
type Leaf = { $value: { components: [number, number, number] }; $extensions?: Record<string, { requestedChroma: number }> };

test('every hue expands to every step, inside sRGB, at or below the requested chroma', () => {
  const def = readScales(join(REPO, SCALES));
  const palette = expandScales(def).palette as Record<string, Record<string, Leaf> | string>;
  const steps = Object.keys(def.lightness);
  for (const [hue, { chroma }] of Object.entries(def.hues)) {
    const scale = palette[hue] as Record<string, Leaf>;
    assert.deepEqual(Object.keys(scale).sort(), [...steps].sort(), hue);
    for (const step of steps) {
      const [l, c, h] = scale[step]!.$value.components;
      assert.equal(l, def.lightness[step]);
      assert.ok(c <= chroma * def.chroma[step]! + 1e-4, `${hue}.${step} chroma`);
      assert.ok(new Color('oklch', [l, c, h]).inGamut('srgb'), `${hue}.${step} in sRGB`);
    }
  }
  assert.ok(palette.white && palette.black, 'fixed colors are expanded');
});

test('a step that would leave sRGB keeps its lightness and hue and records the requested chroma', () => {
  const def: ScaleDefinition = { version: 1, group: 'palette', lightness: { '50': 0.97 }, chroma: { '50': 1 }, hues: { blue: { hue: 256, chroma: 0.3 } } };
  const leaf = (expandScales(def).palette as Record<string, Record<string, Leaf>>).blue!['50']!;
  const [l, c, h] = leaf.$value.components;
  assert.equal(l, 0.97);
  assert.equal(h, 256);
  assert.ok(c < 0.05, `chroma was lowered to ${c}`);
  assert.equal(leaf.$extensions?.['org.datum.scale']?.requestedChroma, 0.3);
  assert.equal(fitChroma(0.5, 0, 0), 0);
});

test('contrast ratios follow WCAG', () => {
  assert.equal(contrastRatio('white', 'black').toFixed(1), '21.0');
  assert.equal(contrastRatio('#777', '#777'), 1);
});

test('a pair below its minimum fails with the ratio, the surface, and where it fails', async () => {
  const dir = fixture();
  edit(dir, 'tokens/theme/light.json', /("text": \{\s*"default": \{\s*"\$value": )"\{palette\.neutral\.900\}"/, '$1"{palette.neutral.400}"');
  const issues = await errors(dir);
  // text.default lists three surfaces, so each failing pair is its own issue.
  assert.deepEqual(issues.map((i) => i.field), ['color.text.default', 'color.text.default', 'color.text.default'], JSON.stringify(issues));
  const issue = issues.find((i) => /against color\.surface\.default,/.test(i.expected));
  assert.equal(issue?.file, 'tokens/theme/light.json');
  assert.match(issue?.expected ?? '', /at least 4\.5:1 against color\.surface\.default, but it is \d+\.\d\d:1 in any brand, theme light, any density/);
});

test('a single contrast pair can be written without a list', async () => {
  const dir = fixture();
  edit(dir, 'tokens/theme/light.json', /("muted": \{\s*"\$value": "\{palette\.neutral\.500\}",\s*"\$extensions": \{\s*"org\.datum\.contrast": )\[([^\]]*)\]/, '$1$2');
  assert.deepEqual(await errors(dir), []);
});

test('a contrast declaration must name an existing color token', async () => {
  const dir = fixture();
  edit(dir, 'tokens/theme/dark.json', /"against": "color\.surface\.default",\s*"min": 4\.5/, '"against": "color.surface.nope", "min": 4.5');
  const [issue] = await errors(dir);
  assert.equal(issue?.field, 'color.text.default.$extensions.org.datum.contrast[0]');
  assert.match(issue?.expected ?? '', /"color\.surface\.nope" is not one/);
});

test('a scale definition is checked against its schema and its curves must match', async () => {
  const dir = fixture();
  const path = join(dir, SCALES);
  const def = JSON.parse(readFileSync(path, 'utf8'));
  delete def.hues.blue.chroma;
  writeFileSync(path, JSON.stringify(def));
  const [issue] = await errors(dir);
  assert.equal(issue?.file, SCALES);
  assert.equal(issue?.field, 'hues.blue.chroma');

  def.hues.blue.chroma = 0.17;
  delete def.chroma['500'];
  writeFileSync(path, JSON.stringify(def));
  const [curve] = await errors(dir);
  assert.equal(curve?.field, 'chroma.500');
});
