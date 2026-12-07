import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expandTypeScale } from '../src/lib/tokens/type-scale.ts';
import type { TypeScaleDefinition } from '../src/lib/tokens/type-scale.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { REPO, fixture } from './helpers.ts';

type Json = Record<string, any>;
const SCALE = 'tokens/primitives/type-scale.json';
const errors = async (dir: string) => (await validateTokens(dir)).issues.filter((i) => i.severity === 'error');
function editJson(dir: string, file: string, change: (d: Json) => void): void {
  const path = join(dir, file);
  const doc = JSON.parse(readFileSync(path, 'utf8')) as Json;
  change(doc);
  writeFileSync(path, JSON.stringify(doc, null, 2));
}

test('each step expands to a size and leading in px and the line-height ratio between them', () => {
  const def = JSON.parse(readFileSync(join(REPO, SCALE), 'utf8')) as TypeScaleDefinition;
  const font = expandTypeScale(def).font as Json;
  for (const [step, { size, leading }] of Object.entries(def.steps)) {
    assert.deepEqual(font.size[step].$value, { value: size, unit: 'px' });
    assert.deepEqual(font.leading[step].$value, { value: leading, unit: 'px' });
    const ratio = font['line-height'][step].$value as number;
    assert.ok(ratio * size >= leading && ratio * size - leading < 0.01, `${step}: ${ratio} x ${size} is just at or over ${leading}px`);
  }
  assert.equal(font['line-height'].$type, 'number');
});

test('compact moves body and control text down one step; headings and brand families hold', async () => {
  const r = await validateTokens(REPO);
  const at = (key: string, path: string) => r.permutations.find((p) => p.key === key)?.tokens.find((t) => t.path === path)?.value as Json;
  const comfortable = 'brand-a.theme-light.density-comfortable';
  const compact = 'brand-a.theme-light.density-compact';
  assert.equal(at(comfortable, 'typography.body.md').fontSize, '16px');
  assert.equal(at(compact, 'typography.body.md').fontSize, '14px');
  assert.ok(at(compact, 'typography.body.md').lineHeight < at(comfortable, 'typography.body.md').lineHeight, 'compact line height is tighter');
  assert.deepEqual(at(compact, 'typography.heading.md'), at(comfortable, 'typography.heading.md'));
  for (const p of r.permutations) {
    for (const s of ['sm', 'md', 'lg']) {
      const v = (path: string) => p.tokens.find((t) => t.path === path)?.value;
      assert.equal(v(`control.${s}.font-size`), v(`type.${s}.font-size`), `${p.key} control.${s}`);
    }
  }
  assert.equal(at('brand-b.theme-light.density-comfortable', 'typography.heading.md').fontFamily.at(-1), 'serif');
  assert.equal(at(comfortable, 'typography.heading.md').fontFamily.at(-1), 'sans-serif');
});

test('a type scale definition is checked against its schema, then its steps', async () => {
  const dir = fixture();
  editJson(dir, SCALE, (d) => { d.steps['300'].leading = 24.5; });
  const [schema] = await errors(dir);
  assert.equal(schema?.file, SCALE);
  assert.equal(schema?.field, 'steps[300].leading');

  editJson(dir, SCALE, (d) => { d.steps['300'].leading = 12; d.steps['500'].size = 18; });
  const issues = await errors(dir);
  assert.deepEqual(issues.map((i) => i.field), ['steps.300.leading', 'steps.500.size'], JSON.stringify(issues));
  assert.match(issues[0]?.expected ?? '', /at least the font size \(16\), but it is 12/);
  assert.match(issues[1]?.expected ?? '', /larger than step 400 \(18\)/);
});

test('a typography composite names all five properties', async () => {
  const dir = fixture();
  editJson(dir, 'tokens/semantic/base.json', (d) => {
    delete d.typography.body.md.$value.lineHeight;
    d.typography.label.sm.$value.textTransform = 'uppercase';
  });
  const issues = await errors(dir);
  const by = (field: string) => issues.find((i) => i.field === field);
  assert.match(by('typography.body.md')?.expected ?? '', /but lineHeight is missing/);
  assert.match(by('typography.label.sm')?.expected ?? '', /but textTransform is not one of them/);
});

test('icon sizes match the leading of their text step, so an icon and its label share a row', async () => {
  const r = await validateTokens(REPO);
  for (const p of r.permutations) {
    const v = (path: string) => p.tokens.find((t) => t.path === path)?.value;
    for (const s of ['sm', 'md', 'lg']) assert.equal(v(`icon.size.${s}`), v(`type.${s}.leading`), `${p.key} icon.size.${s}`);
  }
  const at = (key: string) => r.permutations.find((p) => p.key === key)?.tokens.find((t) => t.path === 'icon.size.md')?.value;
  assert.equal(at('brand-a.theme-light.density-comfortable'), '24px');
  assert.equal(at('brand-a.theme-light.density-compact'), '20px');
});

test('icon strokes have one width in px, the same in every permutation, so it never scales with size', async () => {
  const r = await validateTokens(REPO);
  const widths = new Set(r.permutations.map((p) => p.tokens.find((t) => t.path === 'icon.stroke-width')?.value));
  assert.deepEqual([...widths], ['2px']);
  assert.match(readFileSync(join(REPO, 'packages/tokens/css/datum.css'), 'utf8'), /--icon-stroke-width: var\(--dimension-border-thick\);/);
});
